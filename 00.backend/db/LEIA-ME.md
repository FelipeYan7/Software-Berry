# Banco de dados — guia rápido

Banco: **MySQL 8** · nome de desenvolvimento: `sistema_vendas_dev` · usuário da aplicação: `vendas_app`.

## Como o esquema é versionado

- As tabelas são criadas **somente** pelos scripts de `db/migracoes/`, aplicados em ordem: `V1__...sql`, `V2__...sql`, ...
- Os scripts são **idempotentes**: podem rodar mais de uma vez, só criam o que falta e **nunca apagam** dados.
- A aplicação roda com `spring.jpa.hibernate.ddl-auto=validate`: ao iniciar, **confere** se as entidades Java batem com as tabelas e, se não baterem, **não sobe** e mostra a diferença. Ela nunca altera o banco.
- Mudou uma entidade? Crie um novo arquivo `V<n>__descricao.sql` com a alteração. **Não edite** migrações já aplicadas.
- Os nomes seguem o padrão do Flyway, para que ele possa ser adotado depois sem renomear nada.

| Tabela | Para quê |
|---|---|
| `produto` | Catálogo; `opcoes` guarda as variações (ex.: sabores) em JSON — V2; `categoria`, `unidade`, `alergenicos` — V3 |
| `administrador` | Login do painel (senha em hash BCrypt, e-mail único) |
| `configuracao_loja` | Tema e informações da loja (linha única, JSON). Identidade visual, banners, seções e informações da loja também ficam neste JSON, **sem migração**; imagens entram só pelo id (a url é montada na leitura) |
| `cliente` | Conta do cliente (será usada no login do cliente) |
| `pedido` | Pedidos; `id_cliente` é **opcional** (compra sem login); nasce `PENDENTE` — V2; `chave_checkout` única evita duplicados — V3 |
| `item_pedido` | Itens; guardam cópia do nome, da opção escolhida (ex.: `Sabor: Nozes`) e do preço |

| `imagem` | Imagens enviadas pelo painel: **só caminho e metadados** (o arquivo fica no disco) — V4 |
| `produto_imagem` | Fotos de cada produto, em ordem (a primeira é a capa); excluir o produto remove a ligação, e uma imagem em uso não pode ser excluída — V5 |

Migrações atuais: `V1__estrutura_inicial.sql`, `V2__opcoes_produto_e_pedido_pendente.sql`,
`V3__dados_produto_e_chave_checkout.sql`, `V4__imagens.sql`, `V5__imagens_produto.sql`.

### Arquivos de imagem

Os arquivos ficam na pasta definida por `UPLOADS_DIR` (padrão: `00.backend/uploads`, fora do controle de versão).
Em produção, aponte `UPLOADS_DIR` para uma pasta **persistente** e inclua-a no backup junto com o banco:
o banco guarda só os caminhos, então um sem o outro fica incompleto.
O script `configurar-banco-local.ps1` aplica todas em ordem.

Para conferir um banco sem alterar nada, use `verificar-esquema.sql` (só leitura).
Para levar as migrações ao banco compartilhado, siga `PARA-O-COLEGA.md`.

## Primeira configuração (uma vez por máquina)

Pré-requisito: MySQL 8 instalado e o serviço `MySQL80` rodando.

```powershell
cd 00.backend
powershell -ExecutionPolicy Bypass -File .\db\configurar-banco-local.ps1
```

O script pede:

1. **E-mail e senha do administrador** do painel (você escolhe).
2. **Senha do `root` do MySQL**: usada só nesse momento, não é salva.

Ele cria o banco e o usuário `vendas_app` (com acesso só a esse banco), aplica as migrações e gera
`00.backend/.env.local.ps1` com as variáveis de ambiente. **Esse arquivo contém senhas: não versione e não compartilhe**
(ele já está no `.gitignore`).

Rodou de novo? Ele reaproveita as credenciais do `.env.local.ps1` e só aplica o que faltar.

## Dia a dia: subir o backend

```powershell
cd 00.backend
. .\.env.local.ps1
.\mvnw.cmd spring-boot:run
```

O `. ` (ponto e espaço) no início carrega as variáveis **neste terminal**. A API fica em `http://localhost:8081`.

Na primeira subida, o administrador é criado a partir de `ADMIN_EMAIL`/`ADMIN_SENHA`. Depois disso essas duas linhas
podem ser apagadas do `.env.local.ps1`.

## Testes

```powershell
# Testes rápidos (H2 em memória, não tocam no MySQL)
.\mvnw.cmd test

# Integração REAL com o MySQL local (desfaz tudo o que grava ao final de cada teste)
. .\.env.local.ps1
.\mvnw.cmd test "-Dtest=PersistenciaMySqlTest"
```

## Para o outro integrante (banco compartilhado)

1. Aplicar os scripts de `db/migracoes/` em ordem no banco dele (`CREATE TABLE IF NOT EXISTS`: não altera tabelas
   que já existam — se já houver tabelas com estrutura diferente, a aplicação aponta a diferença ao iniciar).
2. Definir as variáveis `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (mín. 32 caracteres) e, na primeira subida,
   `ADMIN_EMAIL`/`ADMIN_SENHA`.
3. A API usa a porta **8081**.

## Problemas comuns

| Mensagem | O que fazer |
|---|---|
| `Access denied for user 'root'` | Senha do root incorreta. Rode o script de novo. |
| `Could not resolve placeholder 'DB_URL'` / `'JWT_SECRET'` | Faltou carregar as variáveis: `. .\.env.local.ps1` |
| `Schema validation: missing table` / `wrong column type` | Falta aplicar uma migração ou a entidade não bate com a tabela. Rode o script de configuração. |
| `Port 8081 was already in use` | Já existe um backend rodando. Feche-o antes. |
