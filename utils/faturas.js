const { fimDoMes, iso, hoje } = require('./datas');

function dataSegura(ano, mes, dia) {
  return iso(new Date(Date.UTC(ano, mes, Math.min(dia, fimDoMes(ano, mes)))));
}

function ciclo(ano, mes, cartao) {
  const { dia_fechamento: fecha, dia_vencimento: vence } = cartao;
  const fechamento = dataSegura(ano, mes, fecha);
  const vencimento = dataSegura(ano, mes + (vence > fecha ? 0 : 1), vence);
  return { referencia: vencimento.slice(0, 7), fechamento, vencimento };
}

function calcularFatura(dataCompra, cartao, parcela = 1) {
  const [ano, mes, dia] = dataCompra.split('-').map(Number);
  const mesCompra = mes - 1;
  const fechamento = Math.min(cartao.dia_fechamento, fimDoMes(ano, mesCompra));
  const primeiroMes = mesCompra + (dia < fechamento ? 0 : 1);
  return ciclo(ano, primeiroMes + parcela - 1, cartao);
}

function preverFaturas(cartoes, lancamentos, meses, dataBase = hoje()) {
  const [ano, mes, dia] = dataBase.split('-').map(Number);
  return cartoes.map(cartao => {
    const mesAtual = mes - 1;
    const fechamento = Math.min(cartao.dia_fechamento, fimDoMes(ano, mesAtual));
    const primeiroMes = mesAtual + (dia < fechamento ? 0 : 1);
    const faturas = Array.from({ length: meses + 1 }, (_, indice) => ({
      ...ciclo(ano, primeiroMes + indice, cartao),
      lancamentos: [],
      total: 0,
    }));
    const porReferencia = new Map(faturas.map(fatura => [fatura.referencia, fatura]));
    let utilizado = 0;

    for (const item of lancamentos) {
      if (item.fonte_destino_id !== cartao.id) continue;
      const calculada = calcularFatura(item.data, cartao, item.parcela_atual);
      const centavos = Math.round(Number(item.valor) * 100);
      if (calculada.vencimento >= dataBase) utilizado += centavos;
      const fatura = porReferencia.get(calculada.referencia);
      if (!fatura) continue;
      const parcela = item.total_parcelas > 1 ? item.parcela_atual + '/' + item.total_parcelas : null;
      fatura.lancamentos.push({
        id: item.id,
        data: item.data,
        descricao: item.descricao,
        parcela,
        rotulo: parcela ? item.descricao + ' — ' + parcela : item.descricao,
        valor: centavos / 100,
      });
      fatura.total += centavos;
    }

    const limite = Math.round(Number(cartao.limite) * 100);
    return {
      id: cartao.id,
      nome: cartao.nome,
      limite: limite / 100,
      limiteUtilizado: utilizado / 100,
      limiteDisponivel: (limite - utilizado) / 100,
      faturas: faturas.map(fatura => ({ ...fatura, total: fatura.total / 100 })),
    };
  });
}

module.exports = { calcularFatura, preverFaturas };
