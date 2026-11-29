# Docinhos da Nan — Frontend

Frontend do catálogo de vendas em **HTML5 + CSS3 + JavaScript Vanilla (ES6
Modules)**, sem frameworks e sem build. Os dados vêm do **backend Java/Spring
Boot** (`00.backend`); todo o acesso à API fica em `js/api/mockApi.js` (o nome é
histórico: o arquivo começou como API falsa e hoje fala com o servidor real).

A interface de exemplo é a da confeitaria **Docinhos da Nan**, mas nada está
fixo no código: nome, símbolo, cores, textos, categorias, produtos, contato e
FAQ são todos editáveis pelo painel administrativo.

---

## 1. Como rodar

O projeto usa `import`/`export` (ES Modules), e o navegador **bloqueia módulos
abertos via `file://`**. Não abra o `index.html` com duplo clique — use um
servidor local:

**VS Code (recomendado)**

1. Instale a extensão **Live Server**.
2. Botão direito no `index.html` → *Open with Live Server*.

**Ou por linha de comando, na raiz do projeto (recomendado):**

```bash
python 07.frontend/servidor-dev.py 5500      # http://localhost:5500
```

O `servidor-dev.py` é o `http.server` do Python com um ajuste: envia
`Cache-Control: no-cache`, então o navegador sempre confere se o arquivo mudou
(e recebe 304 quando não mudou). Com o `python -m http.server` puro, o navegador
às vezes continuava usando um JS/CSS antigo depois de uma alteração.
Se você usava o servidor antigo, faça **uma vez** Ctrl+F5 para trocar o que
já estava guardado.

**Ao publicar o site:** configure o servidor de hospedagem para enviar
`Cache-Control: no-cache` (ou revalidação equivalente) para `.html`, `.js` e `.css`.

**Checagens automáticas:** abra `http://localhost:5500/index.html?testes` e veja
o Console (F12). São 69 verificações — totais do carrinho, formato exato da
mensagem do WhatsApp e o motor de cores/contraste do painel.
Código em `js/dev/testes.js`.

**Acesso ao painel:** 5 cliques rápidos no ícone de mapa do rodapé (atalho, não
segurança). O login usa e-mail e senha de um administrador cadastrado no
backend — não há credenciais fixas no frontend. Em desenvolvimento com
`spring-boot:test-run`, o admin de teste está em
`00.backend/src/test/resources/application.properties`.

---

## 2. Estrutura de arquivos

```
frontend/
├── index.html                  Casca da SPA: cabeçalho, rodapé, gaveta, modais
├── README.md
│
├── assets/img/                 SVGs dos docinhos + placeholder + favicon
│
├── css/
│   ├── variables.css           ⭐ Design tokens e OS 5 TEMAS (multitema)
│   ├── base.css                Reset, tipografia, botões, campos e estados
│   ├── layout.css              Container, cabeçalho, rodapé, gaveta, grids
│   ├── components.css          Cartão, item de carrinho, modal, toast, ajuda
│   └── admin.css               Login, painel, barra de alterações, prévias
│
└── js/
    ├── main.js                 ⭐ Ponto de entrada: registra rotas e inicia tudo
    │
    ├── api/mockApi.js          ⭐ Único ponto de acesso à API do backend
    ├── data/mockData.js        Cardápio e configurações fictícias (semente)
    │
    ├── state/store.js          Estado global (observer, ~30 linhas)
    ├── services/storage.js     localStorage/sessionStorage à prova de falha
    │
    ├── modules/
    │   ├── router.js           Rotas por hash + guarda de alterações não salvas
    │   ├── guardaSaida.js      Registro da guarda usada pelo roteador
    │   ├── bootstrapDados.js   Carrega cardápio + configurações no store
    │   ├── layoutPublico.js    Cabeçalho/rodapé, tema, Fale Conosco, Easter Egg
    │   ├── catalogo.js         Grid, busca, filtros e estados vazios
    │   ├── carrinho.js         Regras do carrinho (sem DOM), com desfazer
    │   ├── gavetaCarrinho.js   Sidebar do carrinho (só visual)
    │   ├── checkout.js         Modal de finalização + disparo do wa.me
    │   ├── mensagemWhatsapp.js ⭐ Monta o texto do pedido (função pura)
    │   ├── ajudaPublica.js     Janela "Fale Conosco" + FAQ da loja
    │   ├── easterEgg.js        ⭐ 5 cliques no mapa em até 2s
    │   └── tema.js             ⭐ Temas, paleta derivada e contraste WCAG
    │
    ├── admin/
    │   ├── auth.js             Sessão simulada + guarda de rota
    │   ├── login.js            Login com validação em tempo real
    │   ├── painel.js           Casca do painel, abas, barra de alterações
    │   ├── produtos.js         Cardápio: CRUD, busca, ordenação, desfazer
    │   ├── aparencia.js        Design do site: tema, cor, textos, prévia
    │   ├── pedido.js           WhatsApp, saudação, taxa e opções do checkout
    │   ├── atendimento.js      Contato, FAQ e textos de busca vazia
    │   └── ajuda.js            Documentação do painel para a administradora
    │
    ├── ui/                     modal.js · toast.js · overlay.js · formulario.js
    ├── utils/                  dom.js · format.js
    └── dev/testes.js           Checagens automáticas (?testes na URL)
```

---

## 3. Rotas

| Hash                     | Tela                                   | Protegida |
|--------------------------|----------------------------------------|-----------|
| `#/`                     | Catálogo público                       | não       |
| `#/admin/login`          | Login                                  | não       |
| `#/admin/produtos`       | Cardápio (CRUD)                        | sim       |
| `#/admin/aparencia`      | Design do site                         | sim       |
| `#/admin/pedido`         | Pedido e WhatsApp                      | sim       |
| `#/admin/atendimento`    | Atendimento e FAQ                      | sim       |
| `#/admin/ajuda`          | Como usar o painel                     | sim       |

Rota desconhecida cai no catálogo. Rota protegida sem sessão vai para o login.
Rota com **alterações não salvas** pergunta antes de sair.

---

## 4. As 10 heurísticas de Nielsen no código

O relatório de usabilidade do grupo apontou o que já estava bom e o que faltava.
Esta é a tradução ponto a ponto para o código:

| # | Heurística | Onde está |
|---|-----------|-----------|
| 1 | Visibilidade do estado | Contador no carrinho, toast a cada ação, barra "alterações não salvas", carimbo "Salvo às HH:MM", medidor de contraste, prévias ao vivo |
| 2 | Linguagem do mundo real | "Cardápio", "docinho", "Na loja"/"Guardado", nomes dos doces; zero jargão técnico na interface |
| 3 | Controle e liberdade | **Desfazer** ao remover item, esvaziar carrinho e excluir produto; "Continuar escolhendo"; Descartar na barra; confirmação antes de sair da tela |
| 4 | Consistência e padrões | Tokens em `variables.css`, um único componente `cartao()` no painel, mesma hierarquia de botões em todas as telas |
| 5 | Prevenção de erros | Validação enquanto digita (`ui/formulario.js`), botão "−" trava em 1, número do WhatsApp conferido antes de salvar, cor de texto calculada para nunca ficar ilegível |
| 6 | Reconhecer em vez de lembrar | Card mostra foto, nome, descrição, alergênicos e preço juntos; prévia da loja e da mensagem dentro do painel |
| 7 | Flexibilidade e eficiência | Busca + chips de categoria na loja; busca, filtro de status e ordenação no painel; atalho do mapa |
| 8 | Estética e minimalismo | Fundo claro, sem banner extra; cada aba do painel trata de um assunto só |
| 9 | Recuperar-se de erros | Busca sem resultado mostra sugestão **editável** e botão para limpar; erro de login explica o que fazer; mensagens em português simples |
| 10 | Ajuda e documentação | "Fale Conosco" no cabeçalho e rodapé, FAQ editável, alergênicos no card, botões "?" em cada cartão do painel e a aba "Como usar o painel" |

---

## 5. Mensagem do WhatsApp

Gerada por `montarMensagem()` em `js/modules/mensagemWhatsapp.js` — função pura,
fácil de ajustar. O `*` do WhatsApp deixa o trecho em negrito.

```
Oi, Nan! Gostaria de fazer o pedido abaixo 💕

📋 *DETALHES DO PEDIDO*

• Nome: Felipe
• Telefone: (11) 99999-9999

🛒 *ITENS DO CARRINHO*

• 6x Brigadeiro Gourmet (Sabor: Nozes) - R$ 4,50 cada
• 1x Bolo de Pote (Sabor: Prestígio) - R$ 18,90 cada
• 2x Bem-Casado - R$ 6,50 cada

💰 *VALORES*

• Subtotal: R$ 58,90
• Taxa de entrega: R$ 10,00
• Total: R$ 68,90

*Pagamento/Entrega:*

• Forma de Pagamento: Pix
• Forma de Entrega: Retirada com a Nan
```

A URL final é `https://wa.me/<numero>?text=<mensagem codificada>`, aberta em nova
aba. Número, saudação, taxa e listas de pagamento/entrega são editáveis no painel
→ **Pedido e WhatsApp**, com prévia ao vivo.

---

## 6. Multitema e cor da marca

Cinco temas prontos: **Rosa Nan, Neutro, Escuro, Chocolate e Menta**. Toda cor
sai de variáveis CSS em `css/variables.css`; o JS só troca
`<html data-tema="...">`.

Para criar um tema novo, copie um bloco e mude os valores:

```css
:root[data-tema="meu-tema"] {
  --cor-primaria: #ff6b00;
  --fundo: #fffaf5;
  --superficie: #ffffff;
  --texto: #2b1a0e;
  /* ... */
}
```

O `:root` é obrigatório. Sem ele o seletor casaria com qualquer elemento que
tenha `data-tema` — inclusive os botões do seletor de tema no painel — e o tema
"vazaria" para dentro deles.

Depois adicione `{ id: 'meu-tema', nome: 'Meu tema', descricao: '...', amostras: [...] }`
em `TEMAS` (`js/modules/tema.js`) para ele aparecer no painel.

**Cor personalizada.** O admin pode sobrescrever a cor principal. O
`js/modules/tema.js` deriva sozinho:

- `--cor-primaria-hover` — tom de passar o mouse;
- `--cor-primaria-suave` — fundo de selos e chips;
- `--cor-primaria-contraste` — **branco ou escuro, o que for legível**, pela
  fórmula de luminância da WCAG 2.1.

O painel mostra a razão de contraste e o nível (AA/AAA) antes de salvar. Os
testes automáticos verificam que nenhuma cor escolhida produz botão abaixo de
4.5:1.

---

## 7. Segurança

1. **O Easter Egg não protege nada.** É só um atalho para `#/admin/login`.
   Quem protege é o servidor.
2. **Login no backend** (`POST /api/auth/login`): senha conferida com BCrypt,
   resposta com token JWT (8 h) guardado no `sessionStorage` (some ao fechar a
   aba). Toda operação administrativa exige o token com perfil ADMIN.
3. **Limites contra abuso:** 10 pedidos e 10 tentativas de login por IP a cada
   10/15 minutos (HTTP 429).
4. **Preços e totais são calculados no servidor**; o navegador só envia
   produto, quantidade e opções.
5. **XSS:** todo texto vindo de dados passa por `escapar()` (`js/utils/dom.js`)
   antes de ir para o `innerHTML`; links de banners e redes só aceitam `https://`
   ou âncoras internas.
6. **Token expirado:** o `http.js` encerra a sessão e repete a leitura sem o
   token, para a loja nunca deixar de carregar.

Ao publicar: HTTPS obrigatório, `app.cors.allowed-origins` com o domínio real e
cabeçalho `Cache-Control: no-cache` para `.html`, `.js` e `.css`.

---

## 8. API usada pelo frontend

| Função do front | Endpoint | Método | Acesso |
|---|---|---|---|
| `listarProdutos()` / `obterProduto(id)` | `/api/produtos`, `/api/produtos/{id}` | GET | público |
| `criarProduto()` / `restaurarProduto()` | `/api/produtos` | POST | ADMIN |
| `atualizarProduto(id)` | `/api/produtos/{id}` | PUT | ADMIN |
| `excluirProduto(id)` | `/api/produtos/{id}` | DELETE | ADMIN |
| `obterConfiguracoes()` | `/api/configuracoes` | GET | público |
| `salvarConfiguracoes()` / `restaurarPadrao()` | `/api/configuracoes` | PUT / DELETE | ADMIN |
| `criarPedido()` | `/api/pedidos` | POST | público (limitado por IP) |
| `listarPedidos()` | `/api/pedidos` | GET | ADMIN |
| `atualizarStatusPedido(id)` | `/api/pedidos/{id}/status` | PATCH | ADMIN |
| `enviarImagem()` / `substituirImagem(id)` / `excluirImagem(id)` | `/api/imagens`, `/api/imagens/{id}` | POST / PUT / DELETE | ADMIN |
| `autenticar(email, senha)` | `/api/auth/login` | POST | público (limitado por IP) |

As imagens enviadas são servidas em `/uploads/{arquivo}` (leitura pública).
O contrato das configurações está em `CONFIG_SEMENTE` (`js/data/mockData.js`).
