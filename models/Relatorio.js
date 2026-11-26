const { pool, transacao } = require('../database/connection');

class Relatorio {
  static async categorias(usuarioId, intervalo, anterior) {
    const [linhas] = await pool.execute(
      'SELECT c.id, c.nome, c.tipo,' +
      ' SUM(CASE WHEN l.data BETWEEN ? AND ? THEN l.valor ELSE 0 END) AS total,' +
      ' SUM(CASE WHEN l.data BETWEEN ? AND ? THEN l.valor ELSE 0 END) AS anterior' +
      ' FROM lancamentos l JOIN categorias c ON c.id = l.categoria_id AND c.usuario_id = l.usuario_id' +
      ' WHERE l.usuario_id = ? AND (l.data BETWEEN ? AND ? OR l.data BETWEEN ? AND ?)' +
      ' GROUP BY c.id, c.nome, c.tipo ORDER BY total DESC, c.nome, c.id',
      [intervalo.inicio, intervalo.fim, anterior.inicio, anterior.fim, usuarioId,
        intervalo.inicio, intervalo.fim, anterior.inicio, anterior.fim],
    );
    return linhas;
  }

  static async fontesDestinos(usuarioId, { inicio, fim }) {
    const [linhas] = await pool.execute(
      'SELECT f.id, f.nome, f.tipo,' +
      " SUM(CASE WHEN l.tipo = 'entrada' THEN l.valor ELSE 0 END) AS entradas," +
      " SUM(CASE WHEN l.tipo = 'saida' THEN l.valor ELSE 0 END) AS saidas" +
      ' FROM fontes_destinos f LEFT JOIN lancamentos l' +
      ' ON l.usuario_id = f.usuario_id AND l.fonte_destino_id = f.id AND l.data BETWEEN ? AND ?' +
      ' WHERE f.usuario_id = ? GROUP BY f.id, f.nome, f.tipo ORDER BY f.nome, f.id',
      [inicio, fim, usuarioId],
    );
    return linhas;
  }

  static async cartoes(usuarioId) {
    return transacao(async conexao => {
      const [cartoes] = await conexao.execute(
        "SELECT id, nome, dia_fechamento, dia_vencimento, limite FROM fontes_destinos" +
        " WHERE usuario_id = ? AND tipo = 'cartao_credito' ORDER BY nome, id", [usuarioId],
      );
      const [lancamentos] = await conexao.execute(
        'SELECT l.id, l.fonte_destino_id, l.descricao, l.valor, l.data, l.parcela_atual, l.total_parcelas' +
        ' FROM lancamentos l JOIN fontes_destinos f ON f.id = l.fonte_destino_id AND f.usuario_id = l.usuario_id' +
        " WHERE l.usuario_id = ? AND l.tipo = 'saida' AND f.tipo = 'cartao_credito' ORDER BY l.data, l.id",
        [usuarioId],
      );
      return { cartoes, lancamentos };
    });
  }

  static async historicoMensal(usuarioId, { inicio, fim }) {
    const [linhas] = await pool.execute(
      "SELECT DATE_FORMAT(l.data, '%Y-%m') AS mes," +
      " SUM(CASE WHEN l.tipo = 'entrada' THEN l.valor ELSE 0 END) AS entradas," +
      " SUM(CASE WHEN l.tipo = 'saida' THEN l.valor ELSE 0 END) AS saidas," +
      " SUM(CASE WHEN l.tipo = 'saida' AND f.tipo <> 'cartao_credito' THEN l.valor ELSE 0 END) AS saidasSemCartao" +
      ' FROM lancamentos l JOIN fontes_destinos f ON f.id = l.fonte_destino_id AND f.usuario_id = l.usuario_id' +
      " WHERE l.usuario_id = ? AND l.data BETWEEN ? AND ? GROUP BY DATE_FORMAT(l.data, '%Y-%m') ORDER BY mes",
      [usuarioId, inicio, fim],
    );
    return linhas;
  }
}

module.exports = Relatorio;
