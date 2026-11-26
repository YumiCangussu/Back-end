function dividirEmParcelas(centavos, quantidade) {
  const base = Math.floor(centavos / quantidade);
  const resto = centavos % quantidade;
  return Array.from({ length: quantidade }, (_, indice) => base + (indice === 0 ? resto : 0));
}

module.exports = { dividirEmParcelas };
