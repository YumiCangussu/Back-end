USE api_financas;
SET NAMES utf8mb4;

-- Base de demonstração. Execute uma vez em um banco que ainda não contenha estes usuários.
START TRANSACTION;

SET @hash_demo = '$2b$10$bsp5IyUPK9MqkxvtuOSHOuzXCoyhWNYOMrJeQzoopb5hIP431yTMK';

INSERT INTO usuarios (nome, email, cpf, senha_hash)
VALUES ('Ana Demo', 'ana@exemplo.test', '52998224725', @hash_demo);
SET @ana = LAST_INSERT_ID();

INSERT INTO usuarios (nome, email, cpf, senha_hash)
VALUES ('Bruno Demo', 'bruno@exemplo.test', '11144477735', @hash_demo);
SET @bruno = LAST_INSERT_ID();

INSERT INTO categorias (usuario_id, nome, tipo)
SELECT u.id, padrao.nome, padrao.tipo
FROM usuarios u
CROSS JOIN (
  SELECT 'Salário' AS nome, 'entrada' AS tipo
  UNION ALL SELECT 'Outras entradas', 'entrada'
  UNION ALL SELECT 'Alimentação', 'saida'
  UNION ALL SELECT 'Moradia', 'saida'
  UNION ALL SELECT 'Saúde', 'saida'
  UNION ALL SELECT 'Mobilidade', 'saida'
  UNION ALL SELECT 'Lazer', 'saida'
  UNION ALL SELECT 'Educação', 'saida'
  UNION ALL SELECT 'Outras saídas', 'saida'
) padrao
WHERE u.id IN (@ana, @bruno);

INSERT INTO fontes_destinos (usuario_id, nome, tipo)
VALUES (@ana, 'Conta corrente', 'conta');
SET @conta_ana = LAST_INSERT_ID();

INSERT INTO fontes_destinos (usuario_id, nome, tipo)
VALUES (@bruno, 'Conta corrente', 'conta');
SET @conta_bruno = LAST_INSERT_ID();

INSERT INTO fontes_destinos (usuario_id, nome, tipo, dia_fechamento, dia_vencimento, limite)
VALUES (@ana, 'Cartão Demo', 'cartao_credito', 20, 28, 3500.00);
SET @cartao = LAST_INSERT_ID();

SET @ana_salario = (SELECT id FROM categorias WHERE usuario_id = @ana AND nome = 'Salário');
SET @ana_alimentacao = (SELECT id FROM categorias WHERE usuario_id = @ana AND nome = 'Alimentação');
SET @ana_educacao = (SELECT id FROM categorias WHERE usuario_id = @ana AND nome = 'Educação');
SET @bruno_salario = (SELECT id FROM categorias WHERE usuario_id = @bruno AND nome = 'Salário');
SET @bruno_moradia = (SELECT id FROM categorias WHERE usuario_id = @bruno AND nome = 'Moradia');
SET @mes0 = CAST(DATE_FORMAT(CURDATE(), '%Y-%m-01') AS DATE);
SET @mes1 = DATE_SUB(@mes0, INTERVAL 1 MONTH);
SET @mes2 = DATE_SUB(@mes0, INTERVAL 2 MONTH);

INSERT INTO lancamentos (usuario_id, tipo, descricao, valor, data, categoria_id, fonte_destino_id)
VALUES
  (@ana, 'entrada', 'Salário', 5200.00, @mes2, @ana_salario, @conta_ana),
  (@ana, 'saida', 'Mercado', 780.50, @mes2, @ana_alimentacao, @conta_ana),
  (@ana, 'entrada', 'Salário', 5200.00, @mes1, @ana_salario, @conta_ana),
  (@ana, 'saida', 'Mercado', 850.25, @mes1, @ana_alimentacao, @conta_ana),
  (@ana, 'entrada', 'Salário', 5300.00, @mes0, @ana_salario, @conta_ana),
  (@ana, 'saida', 'Mercado', 640.90, @mes0, @ana_alimentacao, @conta_ana),
  (@bruno, 'entrada', 'Salário', 4100.00, @mes2, @bruno_salario, @conta_bruno),
  (@bruno, 'saida', 'Aluguel', 1200.00, @mes2, @bruno_moradia, @conta_bruno),
  (@bruno, 'entrada', 'Salário', 4100.00, @mes1, @bruno_salario, @conta_bruno),
  (@bruno, 'saida', 'Aluguel', 1230.00, @mes1, @bruno_moradia, @conta_bruno),
  (@bruno, 'entrada', 'Salário', 4200.00, @mes0, @bruno_salario, @conta_bruno),
  (@bruno, 'saida', 'Aluguel', 1230.00, @mes0, @bruno_moradia, @conta_bruno);

SET @grupo_demo = UUID();

INSERT INTO lancamentos
  (usuario_id, tipo, descricao, valor, data, categoria_id, fonte_destino_id, parcela_atual, total_parcelas, grupo_parcelamento)
VALUES
  (@ana, 'saida', 'Curso online', 100.02, CURDATE(), @ana_educacao, @cartao, 1, 3, @grupo_demo),
  (@ana, 'saida', 'Curso online', 100.00, CURDATE(), @ana_educacao, @cartao, 2, 3, @grupo_demo),
  (@ana, 'saida', 'Curso online', 100.00, CURDATE(), @ana_educacao, @cartao, 3, 3, @grupo_demo);

COMMIT;
