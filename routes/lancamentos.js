const { Router } = require('express');
const Lancamento = require('../models/Lancamento');
const { validar, encontrado } = require('../utils/erros');
const { TIPOS_LANCAMENTO, texto, inteiro, idRota, centavos } = require('../utils/validacao');
const { dataValida, periodo } = require('../utils/datas');

const router = Router();

function dadosValidos(body, criacao) {
  const { tipo, descricao, valor, data, categoriaId, fonteDestinoId } = body ?? {};
  const erros = {};
  const quantia = centavos(valor);
  const categoria = inteiro(categoriaId);
  const fonte = inteiro(fonteDestinoId);
  const parcelas = body?.parcelas === undefined ? 1 : inteiro(body.parcelas, 1, 48);
  if (!TIPOS_LANCAMENTO.includes(tipo)) erros.tipo = 'Use entrada ou saida.';
  if (!texto(descricao, 120)) erros.descricao = 'Informe uma descrição de até 120 caracteres.';
  if (quantia === null) erros.valor = 'Informe um valor positivo com até duas casas decimais.';
  if (!dataValida(data)) erros.data = 'Informe uma data válida (AAAA-MM-DD).';
  if (categoria === null) erros.categoriaId = 'Informe uma categoria válida.';
  if (fonte === null) erros.fonteDestinoId = 'Informe uma fonte/destino válida.';
  if (criacao && (parcelas === null || (quantia !== null && quantia < parcelas))) {
    erros.parcelas = 'Use de 1 a 48 parcelas, com pelo menos um centavo por parcela.';
  }
  if (!criacao && body?.parcelas !== undefined) erros.parcelas = 'Informe parcelas apenas na criação.';
  validar(erros);
  return { tipo, descricao: descricao.trim(), centavos: quantia, data, categoriaId: categoria, fonteDestinoId: fonte, parcelas };
}

router.get('/', async (req, res) => {
  const intervalo = periodo(req.query, true);
  const { tipo, pagina = '1', categoriaId, fonteDestinoId } = req.query;
  const filtros = { tipo, pagina: inteiro(pagina), categoriaId: inteiro(categoriaId), fonteDestinoId: inteiro(fonteDestinoId) };
  const erros = {};
  if (tipo !== undefined && !TIPOS_LANCAMENTO.includes(tipo)) erros.tipo = 'Use entrada ou saida.';
  if (filtros.pagina === null) erros.pagina = 'Informe um número de página válido.';
  if (categoriaId !== undefined && filtros.categoriaId === null) erros.categoriaId = 'Informe um identificador válido.';
  if (fonteDestinoId !== undefined && filtros.fonteDestinoId === null) erros.fonteDestinoId = 'Informe um identificador válido.';
  validar(erros);
  res.json(await Lancamento.listar(req.auth.id, intervalo, filtros));
});

router.get('/:id', async (req, res) => {
  const item = await Lancamento.buscar(req.auth.id, idRota(req.params.id));
  res.json(encontrado(item, 'Lançamento não encontrado.'));
});

router.post('/', async (req, res) => {
  const item = await Lancamento.criar(req.auth.id, dadosValidos(req.body, true));
  res.status(201).json(item);
});

router.put('/:id', async (req, res) => {
  res.json(await Lancamento.atualizar(req.auth.id, idRota(req.params.id), dadosValidos(req.body, false)));
});

router.delete('/:id', async (req, res) => {
  const { todasParcelas } = req.query;
  if (todasParcelas !== undefined && !['true', 'false'].includes(todasParcelas)) {
    validar({ todasParcelas: 'Use true ou false.' });
  }
  await Lancamento.excluir(req.auth.id, idRota(req.params.id), todasParcelas === 'true');
  res.status(204).end();
});

module.exports = router;
