# Requisições de demonstração

Execute os blocos em ordem no PowerShell 7, com a API em execução e o seed carregado. Cada chamada imprime o código HTTP e devolve o JSON, quando houver.

~~~powershell
$base = 'http://localhost:3000'
function Chamar {
  param($Metodo, $Rota, $Dados = $null, $Token = '')
  $opcoes = @{
    Method = $Metodo
    Uri = "$base$Rota"
    SkipHttpErrorCheck = $true
  }
  if ($Token) { $opcoes.Headers = @{ Authorization = "Bearer $Token" } }
  if ($null -ne $Dados) {
    $opcoes.ContentType = 'application/json; charset=utf-8'
    $opcoes.Body = $Dados | ConvertTo-Json -Depth 5 -Compress
  }
  $resposta = Invoke-WebRequest @opcoes
  Write-Host "$($resposta.StatusCode) $Metodo $Rota"
  if ($resposta.Content) { $resposta.Content | ConvertFrom-Json -NoEnumerate }
}
~~~

## Cadastro e autenticação

Use o primeiro bloco uma vez em uma base nova. O cadastro cria as categorias e a conta padrão. Os dois conflitos apontam para campos diferentes.

~~~powershell
Chamar POST /auth/cadastro @{ nome='Carla'; email='carla@exemplo.test'; cpf='12345678909'; senha='Teste12345' }       # 201
Chamar POST /auth/cadastro @{ nome='Outra'; email=' CARLA@EXEMPLO.TEST '; cpf='39053344705'; senha='Teste12345' } # 409 email
Chamar POST /auth/cadastro @{ nome='Outra'; email='outra@exemplo.test'; cpf='123.456.789-09'; senha='Teste12345' } # 409 cpf
Chamar POST /auth/cadastro @{ nome='Outra'; email='ruim'; cpf='12345678900'; senha='1234' }                        # 400

$ana = (Chamar POST /auth/login @{ email=' ANA@EXEMPLO.TEST '; senha='Demo12345' }).token                         # 200
$bruno = (Chamar POST /auth/login @{ email='bruno@exemplo.test'; senha='Demo12345' }).token                       # 200
Chamar POST /auth/login @{ email='ana@exemplo.test'; senha='senha_errada' }                                       # 401
Chamar GET /auth/me -Token $ana                                                                                  # 200
Chamar GET /lancamentos                                                                                         # 401
Chamar GET /lancamentos -Token 'token-invalido'                                                                   # 401
~~~

## Categorias e fontes/destinos

~~~powershell
$salario = (@(Chamar GET '/categorias?tipo=entrada' -Token $ana).Where({ $_.nome -eq 'Salário' }))[0].id
Chamar GET '/categorias?tipo=saida' -Token $ana
$cat = (Chamar POST /categorias @{ nome='Compras de teste'; tipo='saida' } $ana).id
Chamar POST /categorias @{ nome='Compras de teste'; tipo='saida' } $ana                                           # 409
Chamar PUT "/categorias/$cat" @{ nome='Equipamentos de teste'; tipo='saida' } $ana                               # 200

Chamar GET '/fontes-destinos?tipo=cartao_credito' -Token $ana
Chamar POST /fontes-destinos @{ nome='Cartão inválido'; tipo='cartao_credito' } $ana                               # 400
$cartao = (Chamar POST /fontes-destinos @{ nome='Cartão de teste'; tipo='cartao_credito'; dia_fechamento=1; dia_vencimento=10; limite=1500 } $ana).id
Chamar PUT "/fontes-destinos/$cartao" @{ nome='Cartão de teste'; tipo='cartao_credito'; dia_fechamento=1; dia_vencimento=10; limite=1800 } $ana
~~~

## Lançamentos, isolamento e relatórios

A compra usa a data de hoje. O cartão de teste fecha no dia 1, então a compra entra no ciclo seguinte. As parcelas de R$ 33,34, R$ 33,33 e R$ 33,33 aparecem em faturas consecutivas, com referência no mês do vencimento.

~~~powershell
$hoje = Get-Date
$inicio = $hoje.ToString('yyyy-MM-01')
$fim = ([datetime]$inicio).AddMonths(1).AddDays(-1).ToString('yyyy-MM-dd')
$dados = @{ tipo='saida'; descricao='Notebook de teste'; valor=100; data=$($hoje.ToString('yyyy-MM-dd')); categoriaId=$cat; fonteDestinoId=$cartao }

$invalido = $dados.Clone()
$invalido.categoriaId = $salario
Chamar POST /lancamentos $invalido $ana                                                                           # 400

$compra = Chamar POST /lancamentos ($dados + @{ parcelas=3 }) $ana                                                # 201
$compra.itens | Format-Table id, valor, parcela
$id = $compra.itens[0].id
Chamar GET "/lancamentos?inicio=$inicio&fim=$fim&tipo=saida&categoriaId=$cat&fonteDestinoId=$cartao&pagina=1" -Token $ana
Chamar GET "/lancamentos/$id" -Token $ana                                                                         # 200
Chamar GET "/lancamentos/$id" -Token $bruno                                                                       # 404

$edicao = $dados.Clone()
$edicao.valor = 33.34
$edicao.descricao = 'Notebook de teste revisado'
Chamar PUT "/lancamentos/$id" $edicao $bruno                                                                       # 404
Chamar DELETE "/lancamentos/$id" -Token $bruno                                                                     # 404
Chamar PUT "/lancamentos/$id" $edicao $ana                                                                         # 200

Chamar DELETE "/categorias/$cat" -Token $ana                                                                      # 409
Chamar DELETE "/fontes-destinos/$cartao" -Token $ana                                                               # 409
Chamar GET "/relatorios/categorias?inicio=$inicio&fim=$fim" -Token $ana
Chamar GET "/relatorios/fontes-destinos?inicio=$inicio&fim=$fim" -Token $ana
Chamar GET '/relatorios/faturas?meses=4' -Token $ana | ConvertTo-Json -Depth 8
Chamar GET '/relatorios/faturas?meses=13' -Token $ana                                                              # 400
Chamar GET /saude-financeira -Token $ana

Chamar DELETE "/lancamentos/$($compra.itens[2].id)" -Token $ana                                                    # 204, só a terceira parcela
Chamar DELETE ("/lancamentos/{0}?todasParcelas=true" -f $id) -Token $ana                                           # 204, parcelas restantes
Chamar GET "/lancamentos/$($compra.itens[1].id)" -Token $ana                                                       # 404
Chamar DELETE "/categorias/$cat" -Token $ana                                                                      # 204
Chamar DELETE "/fontes-destinos/$cartao" -Token $ana                                                               # 204
~~~
