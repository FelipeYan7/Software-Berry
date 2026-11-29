# 🧁 SoftwareBerry — Catálogo de vendas com pedido pelo WhatsApp

Sistema web para pequenos empreendedores venderem pela internet sem
mensalidade: a loja publica o cardápio, o cliente monta o carrinho e o pedido
é **registrado no sistema** e **enviado pelo WhatsApp** da loja. Um painel
administrativo permite cadastrar produtos, acompanhar pedidos e personalizar
toda a aparência da loja — sem programar.

> A loja de exemplo é a confeitaria **“Docinhos da Nan”**, mas nome, cores,
> textos, banners e produtos são todos editáveis pelo painel.

**Primeira vez instalando?** Siga o passo a passo para iniciantes:
👉 **[GUIA_DE_INSTALACAO.md](GUIA_DE_INSTALACAO.md)**

---

## Sumário

1. [Funcionalidades](#1-funcionalidades)
2. [Tecnologias](#2-tecnologias)
3. [Estrutura dos diretórios](#3-estrutura-dos-diretórios)
4. [Pré-requisitos](#4-pré-requisitos)
5. [Configuração do MySQL](#5-configuração-do-mysql)
6. [Configuração do backend (Spring Boot)](#6-configuração-do-backend-spring-boot)
7. [Configuração do frontend](#7-configuração-do-frontend)
8. [Como iniciar o sistema](#8-como-iniciar-o-sistema)
9. [Endereços no navegador](#9-endereços-no-navegador)
10. [Painel administrativo](#10-painel-administrativo)
11. [Imagens e personalização](#11-imagens-e-personalização)
12. [Solução de problemas](#12-solução-de-problemas)
13. [Para desenvolvedores](#13-para-desenvolvedores)

---

## 1. Funcionalidades

**Loja (cliente)**
- Cardápio com busca, filtro por categoria, fotos (galeria), alergênicos e opções (ex.: sabores).
- Carrinho que fica salvo no navegador e se atualiza se um preço mudar ou um produto sair da loja.
- Checkout com nome, telefone, pagamento, entrega e observações; o pedido é gravado e a mensagem é aberta no WhatsApp da loja.
- Proteção contra pedido duplicado e contra envio em massa.
- Tema claro/escuro escolhido pelo visitante; layout adaptado para celular, tablet e computador.

**Painel administrativo**
- Login com e-mail e senha (senha guardada criptografada).
- Cardápio: cadastrar, editar, ativar/desativar e excluir produtos; categoria, unidade, alergênicos, opções e **até 8 fotos** (a primeira é a capa).
- Pedidos recebidos: consultar e mudar o status (pendente → confirmado → entregue, ou cancelado).
- **Design do site:** 5 temas, cor da marca, cor secundária, cor de fundo, fonte, estilo de botões e cards, logo e ícone da aba.
- **Minha loja:** até 8 banners (imagem para computador e para celular, título, texto e botão), seções da página (ligar, desligar, reordenar) e informações da loja (descrição, endereço, CNPJ/CPF, redes sociais).
- **Prévia ao vivo** (computador e celular) antes de publicar, com confirmação e opção de descartar.
- Pedido e WhatsApp (número, saudação, taxa de entrega, formas de pagamento e entrega) e Atendimento/FAQ.

## 2. Tecnologias

| Parte | Tecnologias |
|---|---|
| Backend (servidor) | Java 17+, Spring Boot 4.1, Spring Security (JWT + BCrypt), Spring Data JPA, Bean Validation |
| Banco de dados | MySQL 8 (produção/uso real) · H2 (somente testes e modo de desenvolvimento) |
| Frontend (site) | HTML, CSS e JavaScript puros (ES Modules), **sem frameworks e sem build** |
| Ferramentas | Maven Wrapper (`mvnw`, baixa o Maven sozinho), PowerShell, Python 3 (servidor local do site) |

## 3. Estrutura dos diretórios

```text
.
├── 1-configurar-banco.cmd     ← passo 1: cria o banco e as credenciais (uma vez)
├── 2-iniciar-backend.cmd      ← passo 2: inicia o servidor (porta 8081)
├── 3-iniciar-site.cmd         ← passo 3: inicia o site (porta 5500) e abre o navegador
├── GUIA_DE_INSTALACAO.md      ← guia passo a passo para iniciantes (Windows)
├── 00.backend/                ← API em Java/Spring Boot
│   ├── db/
│   │   ├── migracoes/         ← V1…V5: scripts SQL do banco (seguros para repetir)
│   │   ├── configurar-banco-local.ps1
│   │   ├── verificar-esquema.sql   ← conferência do banco (somente leitura)
│   │   ├── LEIA-ME.md
│   │   └── PARA-O-COLEGA.md   ← como aplicar as migrações num banco já existente
│   ├── env.exemplo.ps1        ← exemplo das variáveis de ambiente (sem segredos)
│   ├── src/main/…             ← código da aplicação
│   ├── src/test/…             ← testes automatizados
│   └── pom.xml, mvnw, mvnw.cmd
└── 07.frontend/               ← site (loja + painel)
    ├── index.html
    ├── servidor-dev.py        ← servidor local do site
    ├── css/  js/  assets/
    └── README.md              ← detalhes técnicos do frontend
```

## 4. Pré-requisitos

| Programa | Versão | Para quê | Download oficial |
|---|---|---|---|
| Java (JDK) | 17 ou superior (testado com 21) | Rodar o backend | <https://adoptium.net/> |
| MySQL Server | 8.x (testado com 8.0; 8.4 LTS recomendado) | Banco de dados | <https://dev.mysql.com/downloads/mysql/> |
| Python | 3.x (testado com 3.14) | Servir o site localmente | <https://www.python.org/downloads/> |
| Navegador | Chrome, Edge ou Firefox atual | Usar o sistema | — |
| Git (opcional) | qualquer | Baixar o projeto pelo terminal | <https://git-scm.com/download/win> |

Internet é necessária na **primeira** inicialização do backend (o Maven Wrapper
baixa o Maven e as bibliotecas; depois fica em cache).

## 5. Configuração do MySQL

**Windows (recomendado):** dê dois cliques em **`1-configurar-banco.cmd`**. O script:

1. encontra o MySQL instalado (`C:\Program Files\MySQL\MySQL Server *`);
2. pede a senha do usuário **root** do MySQL (não é salva);
3. cria o banco `sistema_vendas_dev` (utf8mb4) e o usuário `vendas_app`, com acesso **somente** a esse banco;
4. aplica as migrações `V1` a `V5` (só criam o que falta — nada é apagado);
5. na primeira vez, pede o **e-mail e a senha do administrador do painel** e gera `00.backend/.env.local.ps1` com senhas aleatórias.

Pode ser executado de novo quando surgir uma migração nova (reaproveita as credenciais).

**Manual / outro sistema operacional / banco já existente:** aplique
`00.backend/db/migracoes/V1…V5` em ordem com `--default-character-set=utf8mb4`
e confira com `verificar-esquema.sql`. Passo a passo em
[`00.backend/db/PARA-O-COLEGA.md`](00.backend/db/PARA-O-COLEGA.md).

```bash
mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < 00.backend/db/migracoes/V1__estrutura_inicial.sql
# … repita para V2, V3, V4 e V5, nesta ordem
```

## 6. Configuração do backend (Spring Boot)

O backend lê tudo de **variáveis de ambiente** — nenhuma senha fica no código.
No Windows elas ficam em `00.backend/.env.local.ps1` (gerado no passo anterior;
**nunca** vai para o GitHub). Modelo: [`00.backend/env.exemplo.ps1`](00.backend/env.exemplo.ps1).

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DB_URL` | sim | Ex.: `jdbc:mysql://localhost:3306/sistema_vendas_dev` |
| `DB_USERNAME` / `DB_PASSWORD` | sim | Usuário do banco criado para o sistema |
| `JWT_SECRET` | sim | Texto aleatório com **32+ caracteres** (assina o login do painel) |
| `ADMIN_EMAIL` / `ADMIN_SENHA` | só na 1ª vez | Cria o primeiro administrador, se ainda não existir |
| `UPLOADS_DIR` | não | Pasta das imagens enviadas (padrão: `00.backend/uploads`) |

Outras configurações (porta `8081`, limites de upload, origens CORS) estão em
`00.backend/src/main/resources/application.properties`.

O backend **confere** o esquema do banco ao iniciar (`ddl-auto=validate`) e
nunca o altera sozinho: se faltar alguma migração, ele avisa e não sobe.

## 7. Configuração do frontend

Não há instalação nem build. O site só precisa ser servido por HTTP (abrir o
`index.html` com dois cliques **não** funciona: o navegador bloqueia os módulos
JavaScript em `file://`).

- Use **`3-iniciar-site.cmd`** ou `python 07.frontend/servidor-dev.py 5500`.
- O endereço da API está em `07.frontend/js/api/http.js` (`http://localhost:8081`).
- O backend só aceita chamadas vindas de `http://localhost:5500` e `http://127.0.0.1:5500`
  (`app.cors.allowed-origins`). Para usar outra porta/domínio, ajuste os dois.

## 8. Como iniciar o sistema

Na ordem, deixando cada janela **aberta**:

| Passo | Windows (dois cliques) | Equivalente no terminal |
|---|---|---|
| 0. MySQL ligado | serviço do Windows `MySQL80`/`MySQL84` | — |
| 1. Banco (só na 1ª vez) | `1-configurar-banco.cmd` | `cd 00.backend` → `powershell -ExecutionPolicy Bypass -File .\db\configurar-banco-local.ps1` |
| 2. Backend | `2-iniciar-backend.cmd` | `cd 00.backend` → `. .\.env.local.ps1` → `.\mvnw.cmd spring-boot:run` |
| 3. Site | `3-iniciar-site.cmd` | `python 07.frontend/servidor-dev.py 5500` |

O backend está pronto quando a janela mostrar:
`Started BerryBackendApplication in … seconds`.

Para parar: **Ctrl + C** em cada janela (ou feche as janelas).

## 9. Endereços no navegador

| O quê | Endereço |
|---|---|
| Loja | <http://localhost:5500> |
| Painel administrativo | <http://localhost:5500/#/admin/login> |
| API (não é para abrir no navegador) | `http://localhost:8081/api/...` |

## 10. Painel administrativo

- Endereço: <http://localhost:5500/#/admin/login> — ou, na loja, **5 cliques rápidos no ícone de mapa** do rodapé.
- Login: o **e-mail e a senha que você definiu** no passo 1 (`ADMIN_EMAIL` / `ADMIN_SENHA`). Não existe senha padrão.
- Esqueceu a senha? Veja a [seção 12](#12-solução-de-problemas).
- Proteções: 10 tentativas de login por IP a cada 15 minutos; sessão de 8 horas, que termina ao fechar a aba.

## 11. Imagens e personalização

Tudo é feito pelo painel — nenhum arquivo precisa ser editado:

| Onde no painel | O que personaliza |
|---|---|
| **Cardápio** | Produtos e até 8 fotos cada (JPG, PNG ou WebP, até 5 MB e 8000 × 8000 px) |
| **Design do site** | Tema, cores, fonte, botões, cards, logo, ícone da aba e textos da abertura |
| **Minha loja** | Banners (computador e celular), seções da página e informações da loja |
| **Pedido e WhatsApp** | Número do WhatsApp (país + DDD + número, só dígitos, ex.: `5511999999999`), saudação, taxa e formas de pagamento/entrega |
| **Atendimento e FAQ** | Telefone, Instagram, horário, aviso e perguntas frequentes |

As imagens enviadas ficam em `00.backend/uploads/` (o banco guarda só o caminho).
**Faça backup dessa pasta junto com o banco.** Uma instalação nova começa sem
produtos: cadastre-os pelo painel.

## 12. Solução de problemas

| Sintoma | Causa provável | Solução |
|---|---|---|
| Loja mostra “Não foi possível carregar o cardápio” | Backend desligado | Abra `2-iniciar-backend.cmd` e espere o `Started …` |
| `Port 8081 was already in use` | Outro backend já aberto | Feche a outra janela do backend ou veja o [guia](GUIA_DE_INSTALACAO.md#porta-já-está-sendo-usada) |
| `Access denied for user 'vendas_app'` | Senha do banco diferente da do `.env.local.ps1` | Rode `1-configurar-banco.cmd` de novo |
| `Communications link failure` | MySQL desligado | Inicie o serviço `MySQL80`/`MySQL84` em `services.msc` |
| `Schema-validation: missing column/table` | Migração não aplicada | Rode `1-configurar-banco.cmd` de novo |
| `JWT_SECRET … pelo menos 32 caracteres` | Variável ausente ou curta | Gere o `.env.local.ps1` pelo passo 1 |
| “Muitas tentativas de entrar” | Limite de login | Aguarde 15 minutos ou reinicie o backend |
| Esqueci a senha do painel | — | Veja o [guia](GUIA_DE_INSTALACAO.md#esqueci-a-senha-do-painel) |
| Mudança no código não aparece | Navegador com versão antiga | Ctrl + F5 |
| `'python' não é reconhecido` | Python fora do PATH | Reinstale marcando *Add python.exe to PATH* |

Mais casos, explicados passo a passo: [GUIA_DE_INSTALACAO.md](GUIA_DE_INSTALACAO.md#solução-de-problemas).

## 13. Para desenvolvedores

**Testes**

```powershell
cd 00.backend
.\mvnw.cmd test                         # H2 em memória: não toca no MySQL
. .\.env.local.ps1; .\mvnw.cmd test     # inclui 11 testes de integração com o MySQL real
```

- Os testes de MySQL rodam em transação desfeita ao final (nada fica gravado).
- Checagens do frontend: abra <http://localhost:5500/index.html?testes> e veja o Console (F12).

**Modo de desenvolvimento sem MySQL (H2 em arquivo):** `.\mvnw.cmd spring-boot:test-run`
na pasta `00.backend`. Usa os valores de `src/test/resources` — administrador
`admin@teste.local` / `senha-de-teste-123`, **somente para desenvolvimento**.
Os dados ficam em `00.backend/.dados-locais/` (apague a pasta para zerar).

**Arquitetura**
- Backend em camadas: `controller` → `service` → `repository`, com DTOs validados e tratamento centralizado de erros (`GlobalExceptionHandler`).
- Segurança: tudo exige perfil ADMIN, exceto login, leitura do catálogo/configurações, imagens e criação de pedidos. Preços e totais são sempre calculados no servidor.
- Frontend: `js/api/mockApi.js` é o único ponto de acesso à API (nome histórico); estado em `js/state/store.js`; rotas por hash (`#/…`).
- Migrações: novas alterações de banco entram como `V6__…sql`, `V7__…sql` (idempotentes, sem apagar dados).

**Antes de produção:** HTTPS; `app.cors.allowed-origins` com o domínio real;
`Cache-Control: no-cache` para `.html/.js/.css` no servidor do site; `UPLOADS_DIR`
em pasta persistente com backup; atrás de proxy, `server.forward-headers-strategy=native`.

**Limitações conhecidas**
- A sessão do painel (JWT) vale até expirar (8 h), mesmo que o administrador seja removido.
- A fonte “Moderna” usa *Century Gothic* (vem com o Microsoft Office); sem ela, aparece como a fonte padrão.
- Fotos removidas de um produto continuam no disco (permitem o “Desfazer”).
- O envio da mensagem no WhatsApp depende do cliente tocar em “Enviar”; o pedido fica **pendente** até a loja confirmar.
