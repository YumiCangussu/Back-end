const { Router } = require('express');
const Relatorio = require('../models/Relatorio');
const { hoje, mesCivil } = require('../utils/datas');
const { preverFaturas } = require('../utils/faturas');
const { arredondar } = require('../utils/validacao');

const router = Router();

router.get('/', async (req, res) => {
  const dataBase = hoje();
  const [ano, mes] = dataBase.split('-').map(Number);
  const mesAtual = mes - 1;
  const inicio = mesCivil(ano, mesAtual - 3).inicio;
  const ultimoMes = mesCivil(ano, mesAtual - 1);
  const [historico, { cartoes, lancamentos }] = await Promise.all([
    Relatorio.historicoMensal(req.auth.id, { inicio, fim: ultimoMes.fim }),
    Relatorio.cartoes(req.auth.id),
  ]);

  const rendaMedia = historico.reduce((soma, linha) => soma + Number(linha.entradas), 0) / 3;
  const saidasMedias = historico.reduce((soma, linha) => soma + Number(linha.saidasSemCartao), 0) / 3;
  const ultimo = historico.find(linha => linha.mes === ultimoMes.inicio.slice(0, 7));
  const entradas = Number(ultimo?.entradas ?? 0);
  const saidas = Number(ultimo?.saidas ?? 0);
  const taxaPoupanca = entradas > 0 ? arredondar((entradas - saidas) / entradas) : null;

  const previsaoCartoes = preverFaturas(cartoes, lancamentos, 3, dataBase);
  const projecao = Array.from({ length: 3 }, (_, indice) => {
    const referencia = mesCivil(ano, mesAtual + indice + 1).inicio.slice(0, 7);
    let totalFaturas = 0;
    let parcelasFuturas = 0;
    for (const cartao of previsaoCartoes) {
      const fatura = cartao.faturas.find(item => item.referencia === referencia);
      if (!fatura) continue;
      totalFaturas += fatura.total;
      for (const item of fatura.lancamentos) {
        if (item.parcela) parcelasFuturas += item.valor;
      }
    }
    const saidasPrevistas = saidasMedias + totalFaturas;
    return {
      mes: referencia,
      entradas: arredondar(rendaMedia),
      saidas: arredondar(saidasPrevistas),
      faturas: arredondar(totalFaturas),
      parcelasFuturas: arredondar(parcelasFuturas),
      saldoPrevisto: arredondar(rendaMedia - saidasPrevistas),
    };
  });

  const faturasTotal = projecao.reduce((soma, linha) => soma + linha.faturas, 0);
  const comprometimentoCartoes = rendaMedia > 0 ? arredondar(faturasTotal / (3 * rendaMedia)) : null;
  const parcelasFuturas = arredondar(projecao.reduce((soma, linha) => soma + linha.parcelasFuturas, 0));
  const dicas = [];
  if (taxaPoupanca !== null && taxaPoupanca < 0.1) dicas.push('Sua taxa de poupança ficou abaixo de 10% no último mês completo.');
  if (comprometimentoCartoes !== null && comprometimentoCartoes >= 0.3) {
    dicas.push('As faturas projetadas representam pelo menos 30% da renda prevista para o trimestre.');
  }
  for (const linha of projecao) {
    if (linha.saldoPrevisto < 0) dicas.push('As saídas projetadas superam as entradas em ' + linha.mes + '.');
  }

  res.json({
    aviso: 'Informações educativas. Não constituem recomendação financeira profissional.',
    indicadores: { taxaPoupanca, comprometimentoCartoes, parcelasFuturas },
    projecao,
    dicas,
  });
});

module.exports = router;
