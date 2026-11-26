const { Router } = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const protegerRota = require('../middleware/auth');
const { cpfValido } = require('../utils/cpf');
const { texto } = require('../utils/validacao');
const { ErroHttp, validar, encontrado } = require('../utils/erros');

const router = Router();
const hashFicticio = '$2b$10$YfM5SLGvxFujrZKYWpjYwua9VqtZA3otcswgiW2OHXy81bHw4Jjm6';

function normalizarEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

router.post('/cadastro', async (req, res) => {
  const { nome, cpf, senha } = req.body ?? {};
  const email = normalizarEmail(req.body?.email);
  const erros = {};
  if (!texto(nome, 120)) erros.nome = 'Informe um nome de até 120 caracteres.';
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.email = 'E-mail inválido.';
  if (!cpfValido(cpf)) erros.cpf = 'CPF inválido.';
  if (typeof senha !== 'string' || senha.length < 8 || !/\p{L}/u.test(senha) ||
      !/\d/.test(senha) || Buffer.byteLength(senha) > 72) {
    erros.senha = 'Use pelo menos 8 caracteres com letras e números, até 72 bytes.';
  }
  validar(erros);

  try {
    const usuario = await Usuario.cadastrar({
      nome: nome.trim(), email, cpf: cpf.replace(/\D/g, ''), senhaHash: await bcrypt.hash(senha, 10),
    });
    res.status(201).json(usuario);
  } catch (erro) {
    if (erro.code !== 'ER_DUP_ENTRY') throw erro;
    const campo = erro.sqlMessage.includes('uq_usuarios_cpf') ? 'cpf' : 'email';
    const rotulo = campo === 'cpf' ? 'CPF' : 'e-mail';
    throw new ErroHttp(409, 'Usuário já cadastrado.', { [campo]: 'Já existe um usuário com este ' + rotulo + '.' });
  }
});

router.post('/login', async (req, res) => {
  const email = normalizarEmail(req.body?.email);
  const senha = req.body?.senha;
  const credenciaisInvalidas = () => new ErroHttp(401, 'E-mail ou senha inválidos.');
  if (!email || email.length > 160 || typeof senha !== 'string' || !senha || Buffer.byteLength(senha) > 72) {
    throw credenciaisInvalidas();
  }

  const registro = await Usuario.buscarPorEmail(email);
  const confere = await bcrypt.compare(senha, registro?.senha_hash ?? hashFicticio);
  if (!registro || !confere) throw credenciaisInvalidas();
  const { id, nome } = registro;
  const usuario = { id, nome, email: registro.email };
  const token = jwt.sign(usuario, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
  res.json({ token, usuario });
});

router.get('/me', protegerRota, async (req, res) => {
  const usuario = encontrado(await Usuario.buscarPorId(req.auth.id), 'Usuário não encontrado.');
  res.json(usuario);
});

module.exports = router;
