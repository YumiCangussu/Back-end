const { Router } = require('express');
const Categoria = require('../models/Categoria');
const { validar, encontrado } = require('../utils/erros');
const { TIPOS_LANCAMENTO, texto, idRota } = require('../utils/validacao');

const router = Router();

function dadosValidos(body = {}) {
  const { nome, tipo } = body ?? {};
  const erros = {};
  if (!texto(nome, 60)) erros.nome = 'Informe um nome de até 60 caracteres.';
  if (!TIPOS_LANCAMENTO.includes(tipo)) erros.tipo = 'Use entrada ou saida.';
  validar(erros);
  return { nome: nome.trim(), tipo };
}

router.get('/', async (req, res) => {
  const { tipo } = req.query;
  if (tipo !== undefined && !TIPOS_LANCAMENTO.includes(tipo)) validar({ tipo: 'Tipo inválido.' });
  res.json(await Categoria.listar(req.auth.id, tipo));
});

router.post('/', async (req, res) => {
  res.status(201).json(await Categoria.criar(req.auth.id, dadosValidos(req.body)));
});

router.put('/:id', async (req, res) => {
  const item = await Categoria.atualizar(req.auth.id, idRota(req.params.id), dadosValidos(req.body));
  res.json(encontrado(item, 'Categoria não encontrada.'));
});

router.delete('/:id', async (req, res) => {
  const excluidos = await Categoria.excluir(req.auth.id, idRota(req.params.id));
  encontrado(excluidos, 'Categoria não encontrada.');
  res.status(204).end();
});

module.exports = router;
