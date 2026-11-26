function cpfValido(cpf) {
  if (typeof cpf !== 'string' || !/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/.test(cpf)) return false;
  const digitos = cpf.replace(/\D/g, '');
  if (/^(\d)\1{10}$/.test(digitos)) return false;

  function calcularDigito(tamanho) {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) {
      soma += Number(digitos[i]) * (tamanho + 1 - i);
    }
    return (soma * 10) % 11 % 10;
  }

  return calcularDigito(9) === Number(digitos[9]) &&
    calcularDigito(10) === Number(digitos[10]);
}

module.exports = { cpfValido };
