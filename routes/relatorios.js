const { Router } = require('express');
const Relatorio = require('../models/Relatorio');
const { periodo, periodoAnterior } = require('../utils/datas');
const { arredondar, inteiro } = require('../utils/validacao');
const { validar } = require('../utils/erros');
const { preverFaturas } = require('../utils/faturas');

const router = Router();

function resumirCategorias(linhas, tipo) {
  const categorias = linhas.filter(linha => linha.tipo === tipo);
  const total = arredondar(categorias.reduce((soma, linha) => soma + Number(linha.total), 0));

  return {
    total,
    categorias: categorias.map(linha => {
      const atual = Number(linha.total);
      const anterior = Number(linha.anterior);
      return {
        id: linha.id,
        nome: linha.nome,
        total: atual,
        percentual: total > 0 ? arredondar(atual * 100 / total) : 0,
        anterior,
        variacao: anterior > 0 ? arredondar((atual - anterior) * 100 / anterior) : null,
      };
    }),
  };
}

router.get('/categorias', async (req, res) => {
  const intervalo = periodo(req.query);
  const anterior = periodoAnterior(intervalo);
  const linhas = await Relatorio.categorias(req.auth.id, intervalo, anterior);
  res.json({
    periodo: intervalo,
    periodoAnterior: anterior,
    saidas: resumirCategorias(linhas, 'saida'),
    entradas: resumirCategorias(linhas, 'entrada'),
  });
});

router.get('/fontes-destinos', async (req, res) => {
  const intervalo = periodo(req.query);
  const linhas = await Relatorio.fontesDestinos(req.auth.id, intervalo);
  const itens = linhas.map(linha => {
    const { id, nome, tipo } = linha;
    const entradas = Number(linha.entradas);
    const saidas = Number(linha.saidas);
    const item = { id, nome, tipo, entradas, saidas };
    if (tipo === 'conta') item.saldo = arredondar(entradas - saidas);
    return item;
  });
  res.json({ periodo: intervalo, itens });
});

router.get('/faturas', async (req, res) => {
  const meses = inteiro(req.query.meses ?? 3, 1, 12);
  if (meses === null) validar({ meses: 'Informe de 1 a 12 meses.' });
  const { cartoes, lancamentos } = await Relatorio.cartoes(req.auth.id);
  res.json({ meses, cartoes: preverFaturas(cartoes, lancamentos, meses) });
});

module.exports = router;
