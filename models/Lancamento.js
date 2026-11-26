const { randomUUID } = require('node:crypto');
const { pool, transacao } = require('../database/connection');
const Categoria = require('./Categoria');
const FonteDestino = require('./FonteDestino');
const { encontrado, validar } = require('../utils/erros');
const { arredondar } = require('../utils/validacao');
const { dividirEmParcelas } = require('../utils/parcelas');

const campos = 'l.*, c.nome AS categoria_nome, f.nome AS fonte_destino_nome';
const juncao = ' FROM lancamentos l JOIN categorias c ON c.id = l.categoria_id AND c.usuario_id = l.usuario_id' +
  ' JOIN fontes_destinos f ON f.id = l.fonte_destino_id AND f.usuario_id = l.usuario_id';
const tamanhoPagina = 20;

function serializar(linha) {
  return {
    id: linha.id,
    tipo: linha.tipo,
    descricao: linha.descricao,
    valor: Number(linha.valor),
    data: linha.data,
    categoria: { id: linha.categoria_id, nome: linha.categoria_nome },
    fonteDestino: { id: linha.fonte_destino_id, nome: linha.fonte_destino_nome },
    parcela: linha.total_parcelas > 1 ? linha.parcela_atual + '/' + linha.total_parcelas : null,
    grupoParcelamento: linha.grupo_parcelamento,
  };
}

async function verificarVinculos(conexao, usuarioId, dados, quantidade) {
  const categoria = encontrado(await Categoria.buscar(usuarioId, dados.categoriaId, conexao), 'Categoria não encontrada.');
  const fonte = encontrado(await FonteDestino.buscar(usuarioId, dados.fonteDestinoId, conexao), 'Fonte/destino não encontrado.');
  const erros = {};
  if (categoria.tipo !== dados.tipo) erros.categoriaId = 'A categoria deve ser do mesmo tipo do lançamento.';
  if (quantidade > 1 && (fonte.tipo !== 'cartao_credito' || dados.tipo !== 'saida')) {
    erros.parcelas = 'Somente compras em cartão de crédito podem ser parceladas.';
  }
  validar(erros);
  return { categoria, fonte };
}

class Lancamento {
  static async listar(usuarioId, periodo, filtros) {
    const condicoes = ['l.usuario_id = ?', 'l.data BETWEEN ? AND ?'];
    const parametros = [usuarioId, periodo.inicio, periodo.fim];
    for (const [chave, coluna] of Object.entries({
      tipo: 'tipo', categoriaId: 'categoria_id', fonteDestinoId: 'fonte_destino_id',
    })) {
      if (filtros[chave] != null) {
        condicoes.push('l.' + coluna + ' = ?');
        parametros.push(filtros[chave]);
      }
    }
    const onde = ' WHERE ' + condicoes.join(' AND ');
    const { pagina } = filtros;
    return transacao(async conexao => {
      const [[totais]] = await conexao.execute(
        "SELECT COUNT(*) AS quantidade, SUM(CASE WHEN l.tipo = 'entrada' THEN l.valor ELSE 0 END) AS entradas," +
        " SUM(CASE WHEN l.tipo = 'saida' THEN l.valor ELSE 0 END) AS saidas FROM lancamentos l" + onde,
        parametros,
      );
      const [linhas] = await conexao.execute(
        'SELECT ' + campos + juncao + onde + ' ORDER BY l.data DESC, l.id DESC LIMIT ? OFFSET ?',
        [...parametros, tamanhoPagina, (pagina - 1) * tamanhoPagina],
      );
      const entradas = Number(totais.entradas);
      const saidas = Number(totais.saidas);
      return {
        periodo,
        resumo: { entradas, saidas, saldo: arredondar(entradas - saidas) },
        pagina,
        totalPaginas: Math.ceil(totais.quantidade / tamanhoPagina),
        itens: linhas.map(serializar),
      };
    });
  }

  static async buscar(usuarioId, id) {
    const [[linha]] = await pool.execute(
      'SELECT ' + campos + juncao + ' WHERE l.usuario_id = ? AND l.id = ?', [usuarioId, id],
    );
    if (linha) return serializar(linha);
  }

  static async criar(usuarioId, dados) {
    return transacao(async conexao => {
      const { categoria, fonte } = await verificarVinculos(conexao, usuarioId, dados, dados.parcelas);
      const valores = dividirEmParcelas(dados.centavos, dados.parcelas);
      const grupo = dados.parcelas > 1 ? randomUUID() : null;
      const itens = [];
      for (const [indice, valor] of valores.entries()) {
        const [resultado] = await conexao.execute(
          'INSERT INTO lancamentos (usuario_id, tipo, descricao, valor, data, categoria_id, fonte_destino_id,' +
          ' parcela_atual, total_parcelas, grupo_parcelamento) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [usuarioId, dados.tipo, dados.descricao, valor / 100, dados.data, categoria.id, fonte.id,
            indice + 1, dados.parcelas, grupo],
        );
        itens.push(serializar({
          ...dados, id: resultado.insertId, valor: valor / 100,
          categoria_id: categoria.id, categoria_nome: categoria.nome,
          fonte_destino_id: fonte.id, fonte_destino_nome: fonte.nome,
          parcela_atual: indice + 1, total_parcelas: dados.parcelas, grupo_parcelamento: grupo,
        }));
      }
      return grupo ? { grupoParcelamento: grupo, itens } : itens[0];
    });
  }

  static async atualizar(usuarioId, id, dados) {
    return transacao(async conexao => {
      const [[item]] = await conexao.execute(
        'SELECT parcela_atual, total_parcelas, grupo_parcelamento FROM lancamentos WHERE usuario_id = ? AND id = ? FOR UPDATE',
        [usuarioId, id],
      );
      encontrado(item, 'Lançamento não encontrado.');
      const { categoria, fonte } = await verificarVinculos(conexao, usuarioId, dados, item.total_parcelas);
      const valor = dados.centavos / 100;
      await conexao.execute(
        'UPDATE lancamentos SET tipo = ?, descricao = ?, valor = ?, data = ?, categoria_id = ?, fonte_destino_id = ?' +
        ' WHERE usuario_id = ? AND id = ?',
        [dados.tipo, dados.descricao, valor, dados.data, categoria.id, fonte.id, usuarioId, id],
      );
      return serializar({
        ...item, ...dados, id, valor,
        categoria_id: categoria.id, categoria_nome: categoria.nome,
        fonte_destino_id: fonte.id, fonte_destino_nome: fonte.nome,
      });
    });
  }

  static async excluir(usuarioId, id, todasParcelas) {
    return transacao(async conexao => {
      // O grupo é imutável. A exclusão por grupo trava as linhas sempre na ordem do índice.
      const [[item]] = await conexao.execute(
        'SELECT grupo_parcelamento FROM lancamentos WHERE usuario_id = ? AND id = ?', [usuarioId, id],
      );
      encontrado(item, 'Lançamento não encontrado.');
      const porGrupo = todasParcelas && item.grupo_parcelamento;
      const coluna = porGrupo ? 'grupo_parcelamento' : 'id';
      const [resultado] = await conexao.execute(
        'DELETE FROM lancamentos WHERE usuario_id = ? AND ' + coluna + ' = ?',
        [usuarioId, porGrupo || id],
      );
      encontrado(resultado.affectedRows, 'Lançamento não encontrado.');
    });
  }
}

module.exports = Lancamento;
