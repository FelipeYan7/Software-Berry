# 📘 Guia de instalação (Windows) — passo a passo para iniciantes

Este guia leva você do zero até o sistema funcionando no navegador, **sem
precisar saber programar**. Leia com calma e faça um passo de cada vez.
Tempo estimado: 40 a 60 minutos na primeira vez.

> 💡 Sempre que aparecer um termo técnico pela primeira vez, ele vem explicado
> num quadro como este.

---

## Sumário

- [Como o sistema funciona (em 1 minuto)](#como-o-sistema-funciona-em-1-minuto)
- [Parte 1 — Instalar os programas](#parte-1--instalar-os-programas)
- [Parte 2 — Baixar o projeto](#parte-2--baixar-o-projeto)
- [Parte 3 — Criar o banco de dados](#parte-3--criar-o-banco-de-dados)
- [Parte 4 — Iniciar o servidor (backend)](#parte-4--iniciar-o-servidor-backend)
- [Parte 5 — Iniciar o site (frontend)](#parte-5--iniciar-o-site-frontend)
- [Parte 6 — Usar o sistema](#parte-6--usar-o-sistema)
- [Parte 7 — Desligar e ligar de novo](#parte-7--desligar-e-ligar-de-novo)
- [Solução de problemas](#solução-de-problemas)

---

## Como o sistema funciona (em 1 minuto)

O sistema tem **três partes** que precisam estar ligadas ao mesmo tempo:

| Parte | O que é | Onde roda |
|---|---|---|
| 🗄️ **Banco de dados** (MySQL) | Um “arquivo inteligente” onde ficam guardados produtos, pedidos e configurações | Um programa que fica ligado em segundo plano no Windows |
| ⚙️ **Backend** (servidor) | O “cérebro”: confere senhas, calcula preços, grava os pedidos no banco | Uma janela preta que fica aberta (porta 8081) |
| 🖥️ **Frontend** (site) | As telas que você vê no navegador: a loja e o painel | Outra janela preta aberta (porta 5500) + o navegador |

> 💡 **Porta** é como o “número da sala” de um programa dentro do computador.
> O backend atende na sala 8081 e o site na sala 5500. Dois programas não podem
> usar a mesma porta ao mesmo tempo.

Você só vai abrir o navegador no endereço **http://localhost:5500**.

> 💡 **localhost** significa “este próprio computador”. O sistema roda só na
> sua máquina; ninguém de fora consegue acessar.

---

## Parte 1 — Instalar os programas

Você vai instalar **três programas gratuitos**, todos dos sites oficiais.

### 1.1 Java (para o backend)

> 💡 **Java** é a linguagem em que o backend foi escrito. O computador precisa
> do “JDK” (kit do Java) para executá-lo.

1. Abra <https://adoptium.net/>.
2. Clique no botão de download do **Temurin 21 (LTS)** para Windows. Será baixado um arquivo `.msi`.
3. Dê dois cliques no arquivo baixado e clique em **Next**.
4. Na tela **Custom Setup**, procure a opção **Set JAVA_HOME variable**:
   clique no ícone ao lado dela e escolha **“Will be installed on local hard drive”**.
   (Deixe também marcada a opção **Add to PATH**.)

   > 💡 **JAVA_HOME** e **PATH** são “variáveis de ambiente”: anotações do Windows
   > que dizem aos programas onde o Java foi instalado.

5. Clique em **Next** → **Install** → **Finish**.

**Verificar:** abra o **PowerShell** (veja abaixo como) e digite:

```powershell
java -version
```

Deve aparecer algo como `openjdk version "21..."`. Se aparecer
*“java não é reconhecido”*, veja [Erros de Java](#java-não-é-reconhecido).

> 💡 **Como abrir o PowerShell (o “terminal”)**: o terminal é uma janela onde
> você digita comandos em vez de clicar. Clique no botão **Iniciar**, digite
> `PowerShell` e clique em **Windows PowerShell**. Para colar um comando,
> clique com o botão **direito** dentro da janela; depois pressione **Enter**.

### 1.2 MySQL (o banco de dados)

1. Abra <https://dev.mysql.com/downloads/mysql/>.
2. Em **Select Version**, escolha a versão **8.4 (LTS)**. Em **Select Operating System**, deixe **Microsoft Windows**.
3. Na linha **Windows (x86, 64-bit), MSI Installer**, clique em **Download**.
4. Na página seguinte, clique em **“No thanks, just start my download.”** (não precisa criar conta).
5. Abra o arquivo baixado e escolha a instalação **Typical** (típica). Clique em **Install** e depois em **Finish**, deixando marcada a opção de abrir o **MySQL Configurator**.
6. No **MySQL Configurator**, avance com **Next** mantendo os valores sugeridos, e preste atenção em duas telas:
   - **Accounts and Roles:** crie a senha do usuário **root** (o “administrador” do MySQL).
     **Anote essa senha** — você vai precisar dela na Parte 3.
   - **Windows Service:** deixe marcado **Configure MySQL Server as a Windows Service**
     e **Start the MySQL Server at System Startup** (assim o MySQL liga sozinho com o Windows).
     Anote o nome do serviço (normalmente **MySQL84**).
7. Clique em **Execute** e depois em **Finish**.

> 💡 **Serviço do Windows** é um programa que fica ligado em segundo plano, sem
> janela. O MySQL funciona assim.

**Verificar:** aperte **Windows + R**, digite `services.msc` e Enter. Na lista,
procure **MySQL84** (ou **MySQL80**): a coluna *Status* deve dizer **Em execução**.

### 1.3 Python (para servir o site)

1. Abra <https://www.python.org/downloads/> e clique em **Download Python 3.x**.
2. Abra o arquivo baixado.
3. **IMPORTANTE:** na primeira tela, marque **“Add python.exe to PATH”** (lá embaixo).
4. Clique em **Install Now** e depois em **Close**.

**Verificar:** feche e abra de novo o PowerShell e digite:

```powershell
python --version
```

Deve aparecer `Python 3.x.x`. Se abrir a **Microsoft Store**, veja
[Python abre a Microsoft Store](#python-abre-a-microsoft-store-ou-não-é-reconhecido).

---

## Parte 2 — Baixar o projeto

1. Abra a página do repositório no GitHub (o link que você recebeu).
   O repositório é **privado**: você precisa estar logado numa conta do GitHub
   que tenha sido **convidada** pelo dono do projeto.
2. Clique no botão verde **Code** → **Download ZIP**.
3. Abra a pasta **Downloads**, clique com o botão direito no arquivo `.zip` → **Extrair Tudo…**
4. Escolha um lugar simples, por exemplo `C:\Projetos\`, e clique em **Extrair**.

Dentro da pasta extraída você deve ver, entre outros:

```text
1-configurar-banco.cmd
2-iniciar-backend.cmd
3-iniciar-site.cmd
00.backend
07.frontend
README.md
GUIA_DE_INSTALACAO.md
```

> 💡 Chamamos esta pasta de **pasta principal do projeto**.

---

## Parte 3 — Criar o banco de dados

Isso é feito **uma única vez** por computador.

1. Na pasta principal do projeto, dê **dois cliques** em **`1-configurar-banco.cmd`**.
   Uma janela preta vai abrir.

   > Se aparecer o aviso azul **“O Windows protegeu o computador”**, clique em
   > **Mais informações** → **Executar assim mesmo**. O aviso aparece porque o
   > arquivo veio da internet.

2. Como é a primeira vez, a janela vai pedir:
   - **E-mail do administrador:** o e-mail que você vai usar para entrar no painel da loja (ex.: `loja@seuemail.com`).
   - **Senha do administrador:** escolha uma senha com **pelo menos 8 caracteres**.
     *(Os caracteres não aparecem enquanto você digita — é normal. Digite e pressione Enter.)*
   - **Senha do usuário root do MySQL:** a senha que você anotou na Parte 1.2.
3. Aguarde. No final deve aparecer **“Tabelas criadas:”** seguido desta lista:

   ```text
   administrador
   cliente
   configuracao_loja
   imagem
   item_pedido
   pedido
   produto
   produto_imagem
   ```

   e a mensagem verde **“Pronto! Variáveis salvas em …\.env.local.ps1”**.
4. Pressione qualquer tecla para fechar.

**O que aconteceu:** o script criou o banco `sistema_vendas_dev`, um usuário
próprio do sistema (`vendas_app`, com senha aleatória) e as tabelas. As senhas
ficaram no arquivo `00.backend\.env.local.ps1`.

> ⚠️ O arquivo `.env.local.ps1` contém senhas. **Não envie para ninguém e não
> publique.** (Ele já está configurado para nunca ir para o GitHub.)

> 💡 **Migrações** são os arquivos `.sql` em `00.backend\db\migracoes` que criam
> as tabelas. Elas podem ser executadas de novo sem apagar nada: se um dia vier
> uma versão nova do sistema com migração nova, basta rodar o
> `1-configurar-banco.cmd` outra vez.

---

## Parte 4 — Iniciar o servidor (backend)

1. Dê **dois cliques** em **`2-iniciar-backend.cmd`**.
2. **Na primeira vez**, ele baixa ferramentas e bibliotecas da internet. Pode
   levar **de 2 a 10 minutos**, com muito texto passando. Aguarde.
3. Ele está pronto quando aparecer uma linha terminando com:

   ```text
   Started BerryBackendApplication in 4.123 seconds
   ```

   e, na primeira vez, também:

   ```text
   Administrador inicial criado: (o e-mail que você escolheu)
   ```

4. **Deixe esta janela aberta** enquanto usar o sistema. Fechar a janela desliga o servidor.

> Se o Windows perguntar **“Permitir acesso”** no Firewall para o Java, você pode
> clicar em **Cancelar**: o sistema funciona mesmo assim neste computador.

Se aparecer **ERROR** ou a janela fechar sozinha, veja a
[Solução de problemas](#solução-de-problemas).

---

## Parte 5 — Iniciar o site (frontend)

1. Dê **dois cliques** em **`3-iniciar-site.cmd`**.
2. Após uns 3 segundos, o navegador abre sozinho em **http://localhost:5500**.
   Se não abrir, abra o Chrome ou o Edge e digite esse endereço na barra de cima.
3. **Deixe esta janela aberta** também.

> Se o Firewall perguntar sobre o Python, também pode clicar em **Cancelar**.

---

## Parte 6 — Usar o sistema

### A loja

Em **http://localhost:5500** aparece a loja de exemplo (“Docinhos da Nan”).
Numa instalação nova ela começa **sem produtos** — você os cadastra pelo painel.

### O painel administrativo

1. Abra **http://localhost:5500/#/admin/login**
   (ou, na loja, clique **5 vezes rápido** no ícone de **mapa** no rodapé).
2. Entre com o **e-mail e a senha do administrador** que você criou na Parte 3.
3. No menu do painel:

| Seção | Para quê |
|---|---|
| **Cardápio** | Cadastrar produtos: nome, preço, categoria, alergênicos, opções (ex.: sabores) e até 8 fotos |
| **Pedidos recebidos** | Ver os pedidos e mudar o status (confirmar, entregar, cancelar) |
| **Design do site** | Tema, cores, fonte, logo, ícone da aba e textos da abertura |
| **Minha loja** | Banners, ordem das seções da página e informações (endereço, redes sociais) |
| **Pedido e WhatsApp** | **Número do WhatsApp da loja**, mensagem de saudação, taxa de entrega |
| **Atendimento e FAQ** | Telefone, Instagram, horário e perguntas frequentes |
| **Como usar o painel** | Ajuda dentro do próprio sistema |

**Primeiros passos recomendados:**

1. **Pedido e WhatsApp:** informe o número que vai receber os pedidos, com
   país + DDD + número, só dígitos. Exemplo: `5511999999999`.
   Sem isso, o checkout avisa que a loja ainda não configurou o WhatsApp.
2. **Cardápio:** cadastre um produto com foto.
3. **Design do site / Minha loja:** personalize. Use a **prévia ao vivo** para ver
   como fica no computador e no celular, e clique em **Salvar agora** → **Publicar**.
4. Abra a loja e faça um pedido de teste.

**Imagens aceitas:** JPG, PNG ou WebP, até **5 MB** e até 8000 × 8000 pixels.
As imagens ficam guardadas na pasta `00.backend\uploads` — **faça cópia de
segurança dessa pasta** junto com o banco de dados.

---

## Parte 7 — Desligar e ligar de novo

**Para desligar:** clique na janela do backend e pressione **Ctrl + C**; se
perguntar *“Deseja finalizar o arquivo em lotes (S/N)?”*, digite **S** e Enter.
Faça o mesmo na janela do site. (Fechar as janelas no **X** também funciona.)

**Para ligar de novo** (próximas vezes):

1. Confira se o MySQL está ligado (ele liga sozinho com o Windows).
2. Dois cliques em **`2-iniciar-backend.cmd`** e espere o `Started …`.
3. Dois cliques em **`3-iniciar-site.cmd`**.

O `1-configurar-banco.cmd` **não** precisa ser executado de novo.

---

## Solução de problemas

### Porta já está sendo usada

**Mensagem:** `Port 8081 was already in use` (backend) ou `[WinError 10048]`
(site, porta 5500).

**Causa:** já existe uma janela do backend (ou do site) aberta.

**Solução:**
1. Procure na barra de tarefas outra janela preta do sistema e feche-a.
2. Se não encontrar, abra o PowerShell e veja quem usa a porta:

   ```powershell
   netstat -ano | findstr :8081
   ```

   O último número da linha é o **PID** (número do programa). Para encerrá-lo:

   ```powershell
   taskkill /PID 12345 /F
   ```

   (troque `12345` pelo número que apareceu; para o site, use `:5500`).

> ⚠️ Se a porta 8081 for usada por outro programa seu que você precisa manter,
> não o encerre: peça ajuda a um desenvolvedor para trocar a porta.

### O MySQL não inicia

1. **Windows + R** → `services.msc` → Enter.
2. Procure **MySQL84** (ou **MySQL80**), clique com o botão direito → **Iniciar**.
3. Se der erro ao iniciar, reinicie o computador e tente de novo. Se continuar,
   abra o **MySQL Configurator** (menu Iniciar) e escolha **Reconfigure**.

### Senha incorreta

- **No passo 1, `Access denied for user 'root'`:** a senha do root do MySQL está
  errada. Rode o `1-configurar-banco.cmd` de novo e digite com atenção (o teclado
  pode estar com **Caps Lock** ligado).
- **No painel, “E-mail ou senha inválidos”:** confira o e-mail e a senha do
  administrador (veja [Esqueci a senha do painel](#esqueci-a-senha-do-painel)).
- **“Muitas tentativas de entrar”:** proteção contra invasão. Espere **15 minutos**
  ou feche e abra de novo o `2-iniciar-backend.cmd`.

### Esqueci a senha do painel

A senha que você digitou na Parte 3 está anotada no arquivo
`00.backend\.env.local.ps1`, na linha `ADMIN_SENHA`. Para abrir: clique com o
botão direito no arquivo → **Abrir com** → **Bloco de Notas**.

Para **trocar** a senha:

1. No Bloco de Notas, altere o valor entre aspas de `ADMIN_SENHA` (mínimo 8 caracteres) e salve.
2. Feche a janela do backend.
3. Abra o PowerShell e apague o administrador antigo do banco
   (troque `8.4` pela sua versão do MySQL e o e-mail pelo do seu administrador;
   será pedida a senha do **root**):

   ```powershell
   & "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" -u root -p sistema_vendas_dev -e "DELETE FROM administrador WHERE email = 'loja@seuemail.com';"
   ```

4. Abra o `2-iniciar-backend.cmd`: ele cria o administrador de novo com a senha nova
   (aparece `Administrador inicial criado`). Produtos e pedidos **não** são afetados.

### O backend não conecta ao banco

| Mensagem na janela do backend | O que fazer |
|---|---|
| `Communications link failure` | O MySQL está desligado: veja [O MySQL não inicia](#o-mysql-não-inicia) |
| `Access denied for user 'vendas_app'` | Rode o `1-configurar-banco.cmd` de novo (ele refaz a senha do usuário do sistema) |
| `Unknown database 'sistema_vendas_dev'` | O passo 1 não terminou: rode o `1-configurar-banco.cmd` de novo |
| `Schema-validation: missing table` / `missing column` | Falta uma migração: rode o `1-configurar-banco.cmd` de novo |
| `JWT_SECRET … pelo menos 32 caracteres` ou `Could not resolve placeholder 'DB_URL'` | O arquivo `.env.local.ps1` está faltando ou incompleto: rode o `1-configurar-banco.cmd` |

### A página não abre

- **“Não é possível acessar esse site” em localhost:5500:** a janela do
  `3-iniciar-site.cmd` não está aberta (ou foi fechada). Abra-a de novo.
- **Abri o `index.html` com dois cliques e a página ficou em branco:** isso não
  funciona; use sempre o `3-iniciar-site.cmd` e o endereço **http://localhost:5500**.
- **A loja abre, mas aparece “Não foi possível carregar o cardápio”:** o backend
  está desligado ou ainda iniciando. Abra/aguarde o `2-iniciar-backend.cmd` até o
  `Started …` e recarregue a página (**F5**).
- **Use exatamente `localhost:5500`.** Outro endereço ou porta é bloqueado pelo
  servidor por segurança.
- **Atualizei o sistema e a tela parece antiga:** pressione **Ctrl + F5**.

### As imagens não aparecem

- O backend precisa estar ligado: as imagens são entregues por ele.
- As imagens ficam em `00.backend\uploads`. Se essa pasta foi apagada ou movida,
  as fotos somem (o banco guarda só o caminho). Restaure a pasta do seu backup.
- Ao enviar: só são aceitas imagens **JPG, PNG ou WebP**, até **5 MB**.

### Erros de dependências (primeira inicialização)

- **`Could not transfer artifact` / `Connection timed out` / `Unknown host`:** o
  backend não conseguiu baixar as bibliotecas. Confira a internet (e se uma rede
  de empresa/escola bloqueia downloads) e abra o `2-iniciar-backend.cmd` de novo.
- **A primeira vez está demorando muito:** é normal levar alguns minutos.

### Java não é reconhecido

**Mensagens:** `'java' não é reconhecido…` ou `JAVA_HOME not found` /
`The JAVA_HOME environment variable is not defined correctly`.

1. Reinstale o Temurin (Parte 1.1) marcando **Set JAVA_HOME variable** e **Add to PATH**.
2. Feche **todas** as janelas pretas e abra o `2-iniciar-backend.cmd` de novo.

### Python abre a Microsoft Store ou não é reconhecido

1. Reinstale o Python marcando **“Add python.exe to PATH”** (Parte 1.3).
2. Se ainda abrir a Microsoft Store: **Configurações** → **Aplicativos** →
   **Configurações avançadas de aplicativos** → **Aliases de execução de aplicativo**
   → desligue **python.exe** e **python3.exe**.

### “mysql.exe não encontrado” no passo 1

O MySQL não foi instalado em `C:\Program Files\MySQL\…`. Instale pela Parte 1.2
ou, se ele estiver em outro lugar, abra o PowerShell na pasta `00.backend` e informe o caminho:

```powershell
powershell -ExecutionPolicy Bypass -File .\db\configurar-banco-local.ps1 -MysqlExe "D:\MySQL\bin\mysql.exe"
```

> 💡 **Como abrir o PowerShell já dentro de uma pasta:** abra a pasta no
> Explorador de Arquivos, clique na barra de endereço lá em cima, apague o texto,
> digite `powershell` e pressione Enter.

### “A execução de scripts foi desabilitada neste sistema”

Aparece quando um arquivo `.ps1` é aberto diretamente. Use sempre os atalhos
`1-…`, `2-…` e `3-…` (`.cmd`), que já cuidam disso **sem** mudar a segurança do Windows.
