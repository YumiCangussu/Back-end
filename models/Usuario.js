const { pool, transacao } = require('../database/connection');
const Categoria = require('./Categoria');
const FonteDestino = require('./FonteDestino');

class Usuario {
  static async cadastrar({ nome, email, cpf, senhaHash }) {
    return transacao(async conexao => {
      const [resultado] = await conexao.execute(
        'INSERT INTO usuarios (nome, email, cpf, senha_hash) VALUES (?, ?, ?, ?)',
        [nome, email, cpf, senhaHash],
      );
      const id = resultado.insertId;
      await Categoria.criarPadrao(id, conexao);
      await FonteDestino.criar(id, { nome: 'Conta corrente', tipo: 'conta' }, conexao);
      return { id, nome, email };
    });
  }

  static async buscarPorEmail(email) {
    const [[usuario]] = await pool.execute(
      'SELECT id, nome, email, senha_hash FROM usuarios WHERE email = ?', [email],
    );
    return usuario;
  }

  static async buscarPorId(id) {
    const [[usuario]] = await pool.execute(
      'SELECT id, nome, email FROM usuarios WHERE id = ?', [id],
    );
    return usuario;
  }
}

module.exports = Usuario;
