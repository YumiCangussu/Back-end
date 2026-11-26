require('dotenv').config();

const express = require('express');
const { ErroHttp } = require('./utils/erros');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'troque_por_uma_chave_longa_e_aleatoria') {
  throw new Error('Defina JWT_SECRET no .env antes de iniciar a API.');
}

const protegerRota = require('./middleware/auth');
const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use('/auth', require('./routes/auth'));
app.use('/categorias', protegerRota, require('./routes/categorias'));
app.use('/fontes-destinos', protegerRota, require('./routes/fontesDestinos'));
app.use('/lancamentos', protegerRota, require('./routes/lancamentos'));
app.use('/relatorios', protegerRota, require('./routes/relatorios'));
app.use('/saude-financeira', protegerRota, require('./routes/saudeFinanceira'));

app.use((_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

app.use((erro, _req, res, next) => {
  if (res.headersSent) return next(erro);
  if (erro.name === 'UnauthorizedError') return res.status(401).json({ erro: 'Token ausente, inválido ou expirado.' });
  if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  if ([400, 413, 415].includes(erro.status) && erro.type) {
    const mensagem = erro.status === 413 ? 'Corpo da requisição muito grande.' : 'Corpo da requisição inválido.';
    return res.status(erro.status).json({ erro: mensagem });
  }
  if (erro instanceof ErroHttp) {
    const resposta = { erro: erro.message };
    if (erro.campos) resposta.campos = erro.campos;
    return res.status(erro.status).json(resposta);
  }
  if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Já existe um registro com esse nome.' });
  if (erro.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ erro: 'O registro possui lançamentos vinculados.' });
  }
  if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(erro.code)) {
    return res.status(409).json({ erro: 'Houve uma alteração concorrente. Tente novamente.' });
  }

  console.error('Erro interno:', erro.code || erro.name, erro.stack?.split('\n').slice(1).join('\n'));
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
});

if (require.main === module) {
  const porta = Number(process.env.PORT || 3000);
  app.listen(porta, () => console.log('API de finanças rodando na porta ' + porta + '.'));
}

module.exports = app;
