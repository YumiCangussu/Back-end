const { Router } = require('express');
const FonteDestino = require('../models/FonteDestino');
const { validar, encontrado } = require('../utils/erros');
const { TIPOS_FONTE, texto, idRota, inteiro, centavos } = require('../utils/validacao');

const router = Router();

function dadosValidos(body = {}) {
  const { nome, tipo } = body ?? {};
  const erros = {};
  if (!texto(nome, 60)) erros.nome = 'Informe um nome de até 60 caracteres.';
  if (!TIPOS_FONTE.includes(tipo)) erros.tipo = 'Use renda, conta ou cartao_credito.';
  let dia_fechamento = null;
  let dia_vencimento = null;
  let limite = null;
  if (tipo === 'cartao_credito') {
    dia_fechamento = inteiro(body.dia_fechamento, 1, 31);
    dia_vencimento = inteiro(body.dia_vencimento, 1, 31);
    limite = centavos(body.limite);
    if (dia_fechamento === null) erros.dia_fechamento = 'Informe um dia de 1 a 31.';
    if (dia_vencimento === null) erros.dia_vencimento = 'Informe um dia de 1 a 31.';
    if (limite === null) erros.limite = 'Informe um limite positivo com até duas casas decimais.';
  }
  validar(erros);
  return { nome: nome.trim(), tipo, dia_fechamento, dia_vencimento, limite: limite === null ? null : limite / 100 };
}

router.get('/', async (req, res) => {
  const { tipo } = req.query;
  if (tipo !== undefined && !TIPOS_FONTE.includes(tipo)) validar({ tipo: 'Tipo inválido.' });
  res.json(await FonteDestino.listar(req.auth.id, tipo));
});

router.post('/', async (req, res) => {
  res.status(201).json(await FonteDestino.criar(req.auth.id, dadosValidos(req.body)));
});

router.put('/:id', async (req, res) => {
  const item = await FonteDestino.atualizar(req.auth.id, idRota(req.params.id), dadosValidos(req.body));
  res.json(encontrado(item, 'Fonte/destino não encontrado.'));
});

router.delete('/:id', async (req, res) => {
  const excluidos = await FonteDestino.excluir(req.auth.id, idRota(req.params.id));
  encontrado(excluidos, 'Fonte/destino não encontrado.');
  res.status(204).end();
});

module.exports = router;
