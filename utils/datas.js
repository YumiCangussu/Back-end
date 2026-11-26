const { ErroHttp, validar } = require('./erros');
const DIA = 86400000;

function iso(data) {
  return data.toISOString().slice(0, 10);
}

function hoje(agora = new Date()) {
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  return iso(new Date(Date.UTC(ano, mes, agora.getDate())));
}

function dataValida(valor) {
  if (typeof valor !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(valor);
  return Number.isFinite(data.getTime()) && iso(data) === valor;
}

function fimDoMes(ano, mes) {
  return new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
}

function mesCivil(ano, mes) {
  return {
    inicio: iso(new Date(Date.UTC(ano, mes, 1))),
    fim: iso(new Date(Date.UTC(ano, mes + 1, 0))),
  };
}

function periodo(query, usarMesAtual = false) {
  let { inicio, fim } = query;
  if (usarMesAtual) {
    const [ano, mes] = hoje().split('-').map(Number);
    const padrao = mesCivil(ano, mes - 1);
    inicio ??= padrao.inicio;
    fim ??= padrao.fim;
  }
  const erros = {};
  if (!dataValida(inicio)) erros.inicio = 'Informe uma data válida (AAAA-MM-DD).';
  if (!dataValida(fim)) erros.fim = 'Informe uma data válida (AAAA-MM-DD).';
  if (!erros.inicio && !erros.fim && inicio > fim) erros.fim = 'O fim deve ser igual ou posterior ao início.';
  validar(erros);
  return { inicio, fim };
}

function periodoAnterior({ inicio, fim }) {
  const [ano, mes] = inicio.split('-').map(Number);
  const [anoFim, mesFim] = fim.split('-').map(Number);
  const fimAnterior = new Date(Date.parse(inicio) - DIA);
  let inicioAnterior;
  // Intervalos de meses civis são comparados com a mesma quantidade de meses civis.
  if (inicio.endsWith('-01') && fim === mesCivil(anoFim, mesFim - 1).fim) {
    const meses = (anoFim - ano) * 12 + mesFim - mes + 1;
    inicioAnterior = new Date(Date.UTC(ano, mes - 1 - meses, 1));
  } else {
    const duracao = Date.parse(fim) - Date.parse(inicio) + DIA;
    inicioAnterior = new Date(Date.parse(inicio) - duracao);
  }
  if (inicioAnterior.getUTCFullYear() < 1000) {
    throw new ErroHttp(400, 'O período anterior está fora do intervalo aceito.');
  }
  return { inicio: iso(inicioAnterior), fim: iso(fimAnterior) };
}

module.exports = { iso, hoje, dataValida, fimDoMes, mesCivil, periodo, periodoAnterior };
