const { pool } = require('../database/connection');

const categoriasPadrao = [
  ['Salário', 'entrada'], ['Outras entradas', 'entrada'],
  ['Alimentação', 'saida'], ['Moradia', 'saida'], ['Saúde', 'saida'],
  ['Mobilidade', 'saida'], ['Lazer', 'saida'], ['Educação', 'saida'], ['Outras saídas', 'saida'],
];

class Categoria {
  static async criarPadrao(usuarioId, conexao) {
    const valores = categoriasPadrao.flatMap(([nome, tipo]) => [usuarioId, nome, tipo]);
    const marcadores = categoriasPadrao.map(() => '(?, ?, ?)').join(', ');
    await conexao.execute('INSERT INTO categorias (usuario_id, nome, tipo) VALUES ' + marcadores, valores);
  }

  static async listar(usuarioId, tipo) {
    const parametros = [usuarioId];
    if (tipo) parametros.push(tipo);
    const filtro = tipo ? ' AND tipo = ?' : '';
    const [linhas] = await pool.execute(
      'SELECT id, nome, tipo FROM categorias WHERE usuario_id = ?' + filtro + ' ORDER BY nome, id',
      parametros,
    );
    return linhas;
  }

  static async buscar(usuarioId, id, conexao = pool) {
    const bloqueio = conexao === pool ? '' : ' FOR SHARE';
    const [[linha]] = await conexao.execute(
      'SELECT id, nome, tipo FROM categorias WHERE id = ? AND usuario_id = ?' + bloqueio,
      [id, usuarioId],
    );
    return linha;
  }

  static async criar(usuarioId, { nome, tipo }) {
    const [resultado] = await pool.execute(
      'INSERT INTO categorias (usuario_id, nome, tipo) VALUES (?, ?, ?)', [usuarioId, nome, tipo],
    );
    return { id: resultado.insertId, nome, tipo };
  }

  static async atualizar(usuarioId, id, { nome, tipo }) {
    const [resultado] = await pool.execute(
      'UPDATE categorias SET nome = ?, tipo = ? WHERE id = ? AND usuario_id = ?',
      [nome, tipo, id, usuarioId],
    );
    if (resultado.affectedRows) return { id, nome, tipo };
  }

  static async excluir(usuarioId, id) {
    const [resultado] = await pool.execute(
      'DELETE FROM categorias WHERE id = ? AND usuario_id = ?', [id, usuarioId],
    );
    return resultado.affectedRows;
  }
}

module.exports = Categoria;
