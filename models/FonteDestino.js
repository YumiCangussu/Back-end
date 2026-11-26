const { pool, transacao } = require('../database/connection');
const { ErroHttp } = require('../utils/erros');

const campos = 'id, nome, tipo, dia_fechamento, dia_vencimento, limite';

function serializar(linha) {
  if (linha && linha.limite !== null) linha.limite = Number(linha.limite);
  return linha;
}

class FonteDestino {
  static async listar(usuarioId, tipo) {
    const parametros = [usuarioId];
    if (tipo) parametros.push(tipo);
    const filtro = tipo ? ' AND tipo = ?' : '';
    const [linhas] = await pool.execute(
      'SELECT ' + campos + ' FROM fontes_destinos WHERE usuario_id = ?' + filtro + ' ORDER BY nome, id',
      parametros,
    );
    return linhas.map(serializar);
  }

  static async buscar(usuarioId, id, conexao = pool) {
    const bloqueio = conexao === pool ? '' : ' FOR SHARE';
    const [[linha]] = await conexao.execute(
      'SELECT ' + campos + ' FROM fontes_destinos WHERE id = ? AND usuario_id = ?' + bloqueio,
      [id, usuarioId],
    );
    return serializar(linha);
  }

  static async criar(usuarioId, dados, conexao = pool) {
    const { nome, tipo, dia_fechamento = null, dia_vencimento = null, limite = null } = dados;
    const [resultado] = await conexao.execute(
      'INSERT INTO fontes_destinos (usuario_id, nome, tipo, dia_fechamento, dia_vencimento, limite) VALUES (?, ?, ?, ?, ?, ?)',
      [usuarioId, nome, tipo, dia_fechamento, dia_vencimento, limite],
    );
    return { id: resultado.insertId, nome, tipo, dia_fechamento, dia_vencimento, limite };
  }

  static async atualizar(usuarioId, id, dados) {
    const { nome, tipo, dia_fechamento, dia_vencimento, limite } = dados;
    return transacao(async conexao => {
      const [[atual]] = await conexao.execute(
        'SELECT tipo FROM fontes_destinos WHERE id = ? AND usuario_id = ? FOR UPDATE', [id, usuarioId],
      );
      if (!atual) return undefined;
      if (atual.tipo === 'cartao_credito' && tipo !== 'cartao_credito') {
        const [[parcela]] = await conexao.execute(
          'SELECT id FROM lancamentos WHERE usuario_id = ? AND fonte_destino_id = ? AND total_parcelas > 1 LIMIT 1',
          [usuarioId, id],
        );
        if (parcela) throw new ErroHttp(409, 'O cartão possui compras parceladas vinculadas.');
      }
      await conexao.execute(
        'UPDATE fontes_destinos SET nome = ?, tipo = ?, dia_fechamento = ?, dia_vencimento = ?, limite = ? WHERE id = ? AND usuario_id = ?',
        [nome, tipo, dia_fechamento, dia_vencimento, limite, id, usuarioId],
      );
      return { id, ...dados };
    });
  }

  static async excluir(usuarioId, id) {
    const [resultado] = await pool.execute(
      'DELETE FROM fontes_destinos WHERE id = ? AND usuario_id = ?', [id, usuarioId],
    );
    return resultado.affectedRows;
  }
}

module.exports = FonteDestino;
