# Banco de dados — o que aplicar no banco compartilhado

Este pacote leva o banco do sistema ao formato que a aplicação atual espera.
**Nada aqui apaga dados.** Mesmo assim, siga a ordem abaixo: primeiro cópia de
segurança, depois conferência, só então as migrações.

## Conteúdo

| Arquivo | O que faz |
|---|---|
| `verificar-esquema.sql` | **Só leitura.** Mostra o charset do banco e das tabelas, as colunas que faltam e quantas linhas cada tabela tem. |
| `migracoes/V1__estrutura_inicial.sql` | Cria as tabelas que ainda não existem: `produto`, `administrador`, `configuracao_loja`, `cliente`, `pedido`, `item_pedido`. |
| `migracoes/V2__opcoes_produto_e_pedido_pendente.sql` | `produto.opcoes` (variações em JSON), `item_pedido.opcoes` com 1000 caracteres e status inicial `PENDENTE`. |
| `migracoes/V3__dados_produto_e_chave_checkout.sql` | `produto.categoria`, `unidade`, `alergenicos` e `pedido.chave_checkout` (única; evita pedido duplicado). |
| `migracoes/V4__imagens.sql` | Tabela `imagem`: só caminho e metadados (os arquivos ficam no disco do servidor). |
| `migracoes/V5__imagens_produto.sql` | Tabela `produto_imagem`: fotos de cada produto, em ordem. |

Cada script pode ser executado mais de uma vez: ele só cria o que falta.
Personalização da loja (cores, banners, seções) **não precisa de migração**:
fica no JSON da tabela `configuracao_loja`.

## Passo a passo

1. **Cópia de segurança** (obrigatória):
   ```bash
   mysqldump -u USUARIO -p --default-character-set=utf8mb4 --single-transaction NOME_DO_BANCO > backup-antes.sql
   ```
2. **De preferência, teste numa cópia**: crie um banco vazio, importe o
   `backup-antes.sql` nele e faça os passos 3 a 5 primeiro nessa cópia.
3. **Conferência antes**:
   ```bash
   mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < verificar-esquema.sql
   ```
   Guarde o resultado (principalmente `linhas_por_tabela`).
4. **Migrações, na ordem V1 → V5**, sempre com `--default-character-set=utf8mb4`:
   ```bash
   mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < migracoes/V1__estrutura_inicial.sql
   mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < migracoes/V2__opcoes_produto_e_pedido_pendente.sql
   mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < migracoes/V3__dados_produto_e_chave_checkout.sql
   mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < migracoes/V4__imagens.sql
   mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < migracoes/V5__imagens_produto.sql
   ```
   (No MySQL Workbench: abra cada arquivo e execute com o raio ⚡, na mesma ordem.)
5. **Conferência depois**: rode o `verificar-esquema.sql` de novo.
   - `colunas_faltando` deve sair **vazio**;
   - `linhas_por_tabela` deve ser igual ao de antes (nenhum dado some).

## Atenção: acentos e emojis (UTF-8)

O sistema grava textos com acentos e emojis (ex.: “peça com antecedência 💕”).
Para isso, banco e tabelas precisam estar em **utf8mb4**.

- O `verificar-esquema.sql` mostra o charset atual (consultas 1, 2 e 3).
- As tabelas **novas** já são criadas em utf8mb4.
- Se alguma tabela **existente** aparecer como `latin1` ou `utf8`/`utf8mb3`,
  **não converta às pressas**: a conversão reescreve a tabela inteira. Combine
  antes; com backup feito, o comando é
  `ALTER TABLE nome_da_tabela CONVERT TO CHARACTER SET utf8mb4;`.

## Se algo der errado

As migrações não apagam nada, então o normal é só corrigir e rodar de novo.
Para voltar exatamente ao estado anterior, restaure a cópia do passo 1:

```bash
mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < backup-antes.sql
```

## Para a aplicação conectar

A aplicação lê tudo de **variáveis de ambiente** (nada fixo no código):

| Variável | Exemplo |
|---|---|
| `DB_URL` | `jdbc:mysql://localhost:3306/NOME_DO_BANCO` |
| `DB_USERNAME` / `DB_PASSWORD` | usuário com SELECT, INSERT, UPDATE, DELETE no banco |
| `JWT_SECRET` | texto aleatório com pelo menos 32 caracteres |
| `UPLOADS_DIR` | pasta **persistente** para as imagens (faça backup junto com o banco) |
| `ADMIN_EMAIL` / `ADMIN_SENHA` | só na **primeira** inicialização: cria o administrador do painel (senha gravada em hash BCrypt) se ainda não existir um com esse e-mail. Depois, pode remover as duas variáveis. |

O backend confere o esquema ao iniciar (`ddl-auto=validate`) e **nunca** altera
o banco sozinho: se faltar alguma coluna, ele avisa e não sobe.
