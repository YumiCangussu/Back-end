const { validar } = require('./erros');

const TIPOS_LANCAMENTO = ['entrada', 'saida'];
const TIPOS_FONTE = ['renda', 'conta', 'cartao_credito'];

function texto(valor, maximo) {
  return typeof valor === 'string' && valor.trim().length > 0 && valor.trim().length <= maximo;
}

function inteiro(valor, minimo = 1, maximo = 2147483647) {
  if (typeof valor === 'string' && /^\d+$/.test(valor)) valor = Number(valor);
  return Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo ? valor : null;
}

function idRota(valor) {
  const id = inteiro(valor);
  if (id === null) validar({ id: 'Informe um identificador inteiro positivo.' });
  return id;
}

function centavos(valor) {
  if (typeof valor !== 'number' && typeof valor !== 'string') return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(String(valor))) return null;
  const resultado = Math.round(Number(valor) * 100);
  return Number.isSafeInteger(resultado) && resultado > 0 && resultado <= 999999999999 ? resultado : null;
}

function arredondar(valor) {
  return Number(valor.toFixed(2));
}

module.exports = { TIPOS_LANCAMENTO, TIPOS_FONTE, texto, inteiro, idRota, centavos, arredondar };
