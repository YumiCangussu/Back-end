# API de Controle Financeiro

API REST em JavaScript (Node.js e CommonJS), com Express e MySQL. Inclui cadastro e login, categorias, fontes/destinos, lançamentos, relatórios e o desafio de saúde financeira.

## Como executar

É necessário ter Node.js 20 ou superior, npm e um servidor MySQL 8.0.16 ou superior com o cliente `mysql` disponível. Execute os comandos na pasta do projeto.

1. Abra o cliente MySQL com uma conta administradora.

   ~~~powershell
   mysql --default-character-set=utf8mb4 -u root -p
   ~~~

2. No cliente MySQL, execute o esquema, os dados de demonstração e crie o usuário da API. Substitua a senha abaixo antes de executar. O seed deve ser carregado uma vez e usa o mês corrente e os dois meses anteriores.

   ~~~sql
   SOURCE database/schema.sql;
   SOURCE database/seed.sql;
   CREATE USER 'api_financas_app'@'localhost' IDENTIFIED BY 'substitua_por_uma_senha_forte';
   GRANT SELECT, INSERT, UPDATE, DELETE ON api_financas.* TO 'api_financas_app'@'localhost';
   EXIT;
   ~~~

3. Prepare o arquivo `.env` e gere uma chave JWT. Copie o valor gerado para `JWT_SECRET` e preencha `DB_PASSWORD` com a senha escolhida no MySQL.

   ~~~powershell
   Copy-Item .env.example .env
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ~~~

4. Instale as dependências e suba a API.

   ~~~powershell
   npm install
   npm run dev
   ~~~

   Use `npm start` para executar sem o nodemon. A URL padrão é `http://localhost:3000`.

## Usuários de demonstração

| E-mail | Senha |
| --- | --- |
| ana@exemplo.test | Demo12345 |
| bruno@exemplo.test | Demo12345 |

Ana tem um cartão e uma compra em três parcelas. Cada usuário vê exclusivamente seus próprios dados. O token de login vale uma hora. Envie-o no cabeçalho `Authorization: Bearer <token>` ao acessar rotas protegidas.

## Endpoints

| Método | Rota | Finalidade |
| --- | --- | --- |
| POST | /auth/cadastro | Cadastro e criação dos dados padrão |
| POST | /auth/login | Token e dados básicos do usuário |
| GET | /auth/me | Perfil autenticado |
| GET, POST | /categorias | Listar e criar categorias |
| PUT, DELETE | /categorias/:id | Alterar e excluir categorias |
| GET, POST | /fontes-destinos | Listar e criar fontes/destinos |
| PUT, DELETE | /fontes-destinos/:id | Alterar e excluir fontes/destinos |
| GET, POST | /lancamentos | Listar e criar lançamentos |
| GET, PUT, DELETE | /lancamentos/:id | Detalhar, alterar e excluir lançamentos |
| GET | /relatorios/categorias | Entradas e saídas por categoria e comparação |
| GET | /relatorios/fontes-destinos | Movimentação e saldo por conta |
| GET | /relatorios/faturas | Fatura aberta, faturas futuras e limites |
| GET | /saude-financeira | Indicadores, projeção e dicas |

Em [testes/requisicoes.md](testes/requisicoes.md) há comandos para todos os endpoints e para os casos de demonstração do enunciado.

## Regras de cálculo

- A listagem usa 20 itens por página. Os filtros também se aplicam ao resumo, que considera todos os resultados filtrados. Datas omitidas na listagem usam os limites do mês atual.
- Uma compra parcelada registra a mesma data de compra em cada parcela. A diferença em centavos vai para a primeira. O `PUT` atualiza somente a parcela indicada e seu valor. Para excluir a compra inteira, use `?todasParcelas=true`.
- Os relatórios por categoria e fonte/destino consideram a data do lançamento. O relatório por categoria compara meses civis completos com os meses civis anteriores e outros intervalos com a mesma quantidade de dias. A variação percentual é `null` se a base anterior for zero.
- O relatório de faturas inclui a fatura aberta e o número de faturas futuras indicado em `meses` (padrão 3, de 1 a 12). A referência usa o mês de vencimento. O limite utilizado inclui as parcelas cuja fatura vence hoje ou no futuro, inclusive fora da janela exibida.
- Saúde financeira usa a taxa de poupança do último mês completo, o comprometimento da renda projetada com faturas e o valor de parcelas previstas para os próximos três meses. A projeção combina a média de receitas e despesas fora do cartão dos três meses completos anteriores com as faturas conhecidas. Meses sem registros entram como zero. As dicas usam taxa de poupança abaixo de 10%, comprometimento de pelo menos 30% ou saldo previsto negativo.

## Apresentação sugerida (10 minutos)

1. **2 min** — Mostrar a estrutura, o esquema, um modelo, um Router e o middleware JWT.
2. **2 min** — Criar a base com os dois scripts SQL, instalar dependências e iniciar no terminal. Demonstrar cadastro e os dois conflitos de unicidade.
3. **2 min** — Fazer login, mostrar o `401` sem token e os `404` ao consultar, alterar e excluir um item de outro usuário.
4. **2 min** — Demonstrar categorias, fontes/destinos e lançamentos, incluindo categoria incompatível e compra de R$ 100 em três parcelas.
5. **2 min** — Mostrar os três relatórios, conferir onde caíram as parcelas e abrir a rota de saúde financeira.
