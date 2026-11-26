class ErroHttp extends Error {
  constructor(status, mensagem, campos) {
    super(mensagem);
    this.status = status;
    this.campos = campos;
  }
}

function validar(campos) {
  if (Object.keys(campos).length) throw new ErroHttp(400, 'Dados inválidos.', campos);
}

function encontrado(registro, mensagem = 'Registro não encontrado.') {
  if (!registro) throw new ErroHttp(404, mensagem);
  return registro;
}

module.exports = { ErroHttp, validar, encontrado };
