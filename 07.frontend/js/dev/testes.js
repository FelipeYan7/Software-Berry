/**
 * testes.js — checagens rápidas das regras de negócio (sem framework).
 *
 * Como rodar: abra a página com ?testes na URL, ex.:
 *   http://localhost:5500/index.html?testes
 * e veja o resultado no Console do navegador (F12).
 *
 * Cobre o que quebra silenciosamente: totais, formato da mensagem do
 * WhatsApp e o cálculo de cores/contraste do editor de tema.
 */

import { montarMensagem, montarUrlWhatsapp } from '../modules/mensagemWhatsapp.js';
import { formatarMoeda, paraNumero, formatarTelefone, telefoneValido, whatsappLojaValido } from '../utils/format.js';
import { sincronizarComCatalogo, opcoesValidas } from '../modules/carrinho.js';
import { store } from '../state/store.js';
import { urlImagem, urlRelativa } from '../api/mockApi.js';
import { ORIGEM_API } from '../api/http.js';
import { contraste, textoLegivelSobre, derivarPaleta, avaliarContraste, hexValido, corComoTexto, TEMAS, FONTES } from '../modules/tema.js';
import { normalizarSecoes, bannersVisiveis, mover } from '../modules/secoes.js';
import { redesSociais, itensDeContato, htmlSecoes } from '../modules/secoesLoja.js';

const resultados = [];

function verificar(nome, condicao, detalhe = '') {
  resultados.push({ teste: nome, resultado: condicao ? '✅ passou' : '❌ falhou', detalhe });
}

// =================== 1. FORMATO DA MENSAGEM (contrato do briefing) ========

const ITENS_BRIEFING = [
  { quantidade: 2, nome: 'Camiseta Básica Preta', preco: 59.9, opcoes: { Tam: 'G' } },
  { quantidade: 1, nome: 'Calça Jeans Slim', preco: 120.0, opcoes: { Tam: '42' } },
  { quantidade: 1, nome: 'Meia Cano Curto Branca', preco: 15.0, opcoes: {} },
];

const subtotalBriefing = ITENS_BRIEFING.reduce((s, i) => s + i.preco * i.quantidade, 0);
const totaisBriefing = { subtotal: subtotalBriefing, taxa: 10, total: subtotalBriefing + 10 };

const mensagemBriefing = montarMensagem({
  cliente: { nome: 'Felipe', telefone: '(11) 99999-9999', pagamento: 'A definir', entrega: 'A definir' },
  itens: ITENS_BRIEFING,
  totais: totaisBriefing,
  config: {},
});

verificar('Subtotal do briefing = R$ 254,80', formatarMoeda(subtotalBriefing) === 'R$ 254,80', formatarMoeda(subtotalBriefing));
verificar('Total do briefing = R$ 264,80', formatarMoeda(totaisBriefing.total) === 'R$ 264,80', formatarMoeda(totaisBriefing.total));
verificar('Cabeçalho de detalhes', mensagemBriefing.includes('📋 *DETALHES DO PEDIDO*'));
verificar('Cabeçalho de itens', mensagemBriefing.includes('🛒 *ITENS DO CARRINHO*'));
verificar('Cabeçalho de valores', mensagemBriefing.includes('💰 *VALORES*'));
verificar('Bloco pagamento/entrega', mensagemBriefing.includes('*Pagamento/Entrega:*'));
verificar('Item com variação', mensagemBriefing.includes('• 2x Camiseta Básica Preta (Tam: G) - R$ 59,90 cada'));
verificar('Item sem variação', mensagemBriefing.includes('• 1x Meia Cano Curto Branca - R$ 15,00 cada'));
verificar('Linha de total', mensagemBriefing.includes('• Total: R$ 264,80'));
verificar('Saudação some quando vazia', !mensagemBriefing.startsWith('\n'));

// ============ 2. MESMO FORMATO COM O CARDÁPIO DA DOCERIA =================

const ITENS_NAN = [
  { quantidade: 6, nome: 'Brigadeiro Gourmet', preco: 4.5, opcoes: { Sabor: 'Nozes' } },
  { quantidade: 1, nome: 'Bolo de Pote', preco: 18.9, opcoes: { Sabor: 'Prestígio' } },
  { quantidade: 2, nome: 'Bem-Casado', preco: 6.5, opcoes: {} },
];

const subtotalNan = ITENS_NAN.reduce((s, i) => s + i.preco * i.quantidade, 0);
const mensagemNan = montarMensagem({
  cliente: { nome: 'Ana', telefone: '(11) 98888-7777', pagamento: 'Pix', entrega: 'Retirada com a Nan' },
  itens: ITENS_NAN,
  totais: { subtotal: subtotalNan, taxa: 0, total: subtotalNan },
  config: { saudacao: 'Oi, Nan! Gostaria de fazer o pedido abaixo 💕' },
});

verificar('Subtotal da doceria = R$ 58,90', formatarMoeda(subtotalNan) === 'R$ 58,90', formatarMoeda(subtotalNan));
verificar('Saudação entra na primeira linha', mensagemNan.startsWith('Oi, Nan!'));
verificar('Variação "Sabor" aparece', mensagemNan.includes('• 6x Brigadeiro Gourmet (Sabor: Nozes) - R$ 4,50 cada'));
verificar('Taxa zero continua visível', mensagemNan.includes('• Taxa de entrega: R$ 0,00'));
verificar('Pagamento escolhido entra', mensagemNan.includes('• Forma de Pagamento: Pix'));

// =========================== 3. URL DO WHATSAPP ==========================

const url = montarUrlWhatsapp('+55 (11) 99999-9999', 'oi tudo bem?');
verificar('URL limpa a pontuação do número', url.startsWith('https://wa.me/5511999999999?text='), url.slice(0, 40));
verificar('URL codifica a mensagem', url.includes('oi%20tudo%20bem%3F'));

// Mensagem completa ida e volta: nada se perde na codificação (quebras de
// linha, emoji, "*", "&", "#" e "?" que quebrariam a URL se fossem crus).
const urlNan = montarUrlWhatsapp('5511999999999', mensagemNan + '\n• Obs: troco p/ R$ 50 & sem #nozes?');
const [destinoNan, textoNan] = urlNan.replace('https://wa.me/', '').split('?text=');
verificar('URL: destinatário é só o número da loja', destinoNan === '5511999999999', destinoNan);
verificar('URL: texto decodificado é idêntico à mensagem',
  decodeURIComponent(textoNan) === mensagemNan + '\n• Obs: troco p/ R$ 50 & sem #nozes?');
verificar('URL: sem caracteres crus que quebram a query', !/[\s&#?]/.test(textoNan));
verificar('URL: quebra de linha vira %0A', textoNan.includes('%0A'));

// WhatsApp da LOJA: país + DDD + número, só dígitos (mesma regra do backend).
verificar('WhatsApp da loja: 13 dígitos válido', whatsappLojaValido('5511999999999'));
verificar('WhatsApp da loja: 12 dígitos (fixo) válido', whatsappLojaValido('551133334444'));
verificar('WhatsApp da loja: sem código do país é inválido', !whatsappLojaValido('11912345678'));
verificar('WhatsApp da loja: formatado é inválido', !whatsappLojaValido('(11) 91234-5678'));
verificar('WhatsApp da loja: vazio = não configurado', !whatsappLojaValido(''));

// ====================== 3a. URLS DAS FOTOS ENVIADAS ======================
// Exibir: endereço completo do backend. Gravar: só o caminho (nunca o host).

const completa = urlImagem('/uploads/abc.png');
verificar('Foto: /uploads vira endereço completo', completa === `${ORIGEM_API}/uploads/abc.png`, completa);
verificar('Foto: volta a ser relativa para gravar', urlRelativa(completa) === '/uploads/abc.png');
verificar('Foto: ilustração do sistema não muda', urlImagem('assets/img/produto-01.svg') === 'assets/img/produto-01.svg'
  && urlRelativa('assets/img/produto-01.svg') === 'assets/img/produto-01.svg');
verificar('Foto: URL externa não muda', urlRelativa('https://exemplo.com/a.jpg') === 'https://exemplo.com/a.jpg');

// ================= 3b. CARRINHO × CATÁLOGO DA API ========================
// Roda sobre o store real e devolve o carrinho original ao final.

const carrinhoOriginal = store.get().carrinho;
store.set({
  carrinho: [
    { id: '1', produtoId: 1, nome: 'Antigo', preco: 1, imagem: '', opcoes: {}, quantidade: 2 },
    { id: '2', produtoId: 2, nome: 'Excluído', preco: 5, imagem: '', opcoes: {}, quantidade: 1 },
    { id: '3', produtoId: 3, nome: 'Inativo', preco: 5, imagem: '', opcoes: {}, quantidade: 1 },
    { id: '4', produtoId: 4, nome: 'Qtd inválida', preco: 5, imagem: '', opcoes: {}, quantidade: 0 },
    { id: '5', produtoId: 5, nome: 'Muito', preco: 2, imagem: '', opcoes: {}, quantidade: 500 },
  ],
});
const sinc = sincronizarComCatalogo([
  { id: 1, nome: 'Novo nome', preco: 7.5, imagem: 'x.svg', ativo: true },
  { id: 3, nome: 'Inativo', preco: 5, imagem: '', ativo: false },
  { id: 4, nome: 'Qtd inválida', preco: 5, imagem: '', ativo: true },
  { id: 5, nome: 'Muito', preco: 2, imagem: '', ativo: true },
]);
const sincronizado = store.get().carrinho;
store.set({ carrinho: carrinhoOriginal });

verificar('Carrinho: preço e nome vêm da API', sincronizado[0]?.preco === 7.5 && sincronizado[0]?.nome === 'Novo nome');
verificar('Carrinho: remove excluído, inativo e qtd inválida',
  sinc.removidos.join('|') === 'Excluído|Inativo|Qtd inválida', sinc.removidos.join('|'));
verificar('Carrinho: avisa o que foi atualizado', sinc.atualizados.join('|') === 'Novo nome');
verificar('Carrinho: quantidade limitada a 99', sincronizado.find((i) => i.produtoId === 5)?.quantidade === 99);

// Opções (variações): mesma regra do backend — um valor válido por grupo.
const SABOR = [{ nome: 'Sabor', valores: ['Tradicional', 'Nozes'] }];
verificar('Opções: escolha válida', opcoesValidas({ Sabor: 'Nozes' }, SABOR));
verificar('Opções: valor que não existe é inválido', !opcoesValidas({ Sabor: 'Morango' }, SABOR));
verificar('Opções: faltou escolher é inválido', !opcoesValidas({}, SABOR));
verificar('Opções: grupo a mais é inválido', !opcoesValidas({ Sabor: 'Nozes', Tam: 'G' }, SABOR));
verificar('Opções: produto sem variações aceita {}', opcoesValidas({}, []));

const carrinhoOriginal2 = store.get().carrinho;
store.set({ carrinho: [
  { id: '9::Sabor:Morango', produtoId: 9, nome: 'Trufa', preco: 5, imagem: '', opcoes: { Sabor: 'Morango' }, quantidade: 1 },
] });
const sincOpcao = sincronizarComCatalogo([{ id: 9, nome: 'Trufa', preco: 5, ativo: true, opcoes: SABOR }]);
store.set({ carrinho: carrinhoOriginal2 });
verificar('Carrinho: remove item com opção que saiu do produto', sincOpcao.removidos.join() === 'Trufa');

// Mensagem com número do pedido e opções vindas do backend (texto).
const mensagemPedido = montarMensagem({
  cliente: { nome: 'Ana', telefone: '(11) 98888-7777', pagamento: 'Pix', entrega: 'Retirada' },
  itens: [{ quantidade: 2, nome: 'Trufa', preco: 7, opcoes: 'Sabor: Maracujá' }],
  totais: { subtotal: 14, taxa: 0, total: 14 },
  numeroPedido: 42,
});
verificar('Mensagem: traz o número do pedido', mensagemPedido.includes('• Pedido nº 42'));
verificar('Mensagem: opções em texto do backend', mensagemPedido.includes('• 2x Trufa (Sabor: Maracujá) - R$ 7,00 cada'));

// ============================ 4. FORMATAÇÃO ==============================

verificar('paraNumero aceita vírgula', paraNumero('59,90') === 59.9, String(paraNumero('59,90')));
verificar('paraNumero aceita R$ e milhar', paraNumero('R$ 1.234,56') === 1234.56, String(paraNumero('R$ 1.234,56')));
verificar('Máscara de telefone', formatarTelefone('11999999999') === '(11) 99999-9999');
verificar('Telefone de 10 dígitos é válido', telefoneValido('1133334444'));
verificar('Telefone curto é inválido', !telefoneValido('11999'));

// ================= 5. MOTOR DE CORES DO PAINEL (novo) ====================

verificar('hexValido aceita com e sem #', hexValido('#d94f83') && hexValido('d94f83'));
verificar('hexValido rejeita lixo', !hexValido('rosa') && !hexValido('#12345'));

verificar('Contraste preto x branco = 21', Math.round(contraste('#000000', '#ffffff')) === 21,
  contraste('#000000', '#ffffff').toFixed(2));

verificar('Cor clara pede texto escuro', textoLegivelSobre('#ffe066') === '#1a1016', textoLegivelSobre('#ffe066'));
verificar('Cor escura pede texto branco', textoLegivelSobre('#4a2c20') === '#ffffff', textoLegivelSobre('#4a2c20'));

const paletaNan = derivarPaleta('#d94f83', false);
verificar('Paleta gera 4 tokens',
  Boolean(paletaNan.primaria && paletaNan.hover && paletaNan.suave && paletaNan.contraste));
verificar('Hover é mais escuro que a base (tema claro)',
  contraste(paletaNan.hover, '#ffffff') > contraste(paletaNan.primaria, '#ffffff'));
verificar('Tom suave é bem claro',
  contraste(paletaNan.suave, '#ffffff') < 1.6, contraste(paletaNan.suave, '#ffffff').toFixed(2));

// O ponto central: nenhuma cor escolhida pode gerar botão ilegível.
const CORES_DE_TESTE = ['#d94f83', '#ffe066', '#000000', '#ffffff', '#17957c', '#96603a', '#7c3aed', '#f0f0f0'];
const todasLegiveis = CORES_DE_TESTE.every((cor) => {
  const paleta = derivarPaleta(cor, false);
  return avaliarContraste(paleta.primaria, paleta.contraste).razao >= 4.5;
});
verificar('Toda cor escolhida gera botão legível (WCAG AA)', todasLegiveis,
  CORES_DE_TESTE.map((c) => {
    const p = derivarPaleta(c, false);
    return `${c}:${avaliarContraste(p.primaria, p.contraste).razao.toFixed(1)}`;
  }).join(' '));

verificar('Contraste baixo é sinalizado', !avaliarContraste('#ffe066', '#ffffff').ok);

// Cor da marca usada como TEXTO (selo, links, chips): legível em todos os temas.
const ilegiveis = [];
TEMAS.forEach(({ id, amostras: [, fundo, superficie] }) => {
  CORES_DE_TESTE.forEach((cor) => {
    const texto = corComoTexto(cor, id);
    const pior = Math.min(contraste(texto, fundo), contraste(texto, superficie));
    if (pior < 4.5) ilegiveis.push(`${id}/${cor}=${pior.toFixed(2)}`);
  });
});
verificar('Cor da marca como texto: contraste ≥ 4,5 em todos os temas', ilegiveis.length === 0, ilegiveis.join(' '));
verificar('Fonte "arredondada" (sem efeito no Windows/Android) não é mais oferecida', !FONTES.some((f) => f.id === 'arredondada'));
verificar('Cor da marca como texto: cor já legível não muda', corComoTexto('#7c3aed', 'claro') === '#7c3aed');
verificar('Temas de fábrica: texto do botão principal ≥ 4,5', TEMAS.every((t) => {
  const p = t.amostras[0];
  return contraste(p, t.id === 'escuro' ? '#1b1016' : '#ffffff') >= 4.5;
}), TEMAS.map((t) => `${t.id}:${contraste(t.amostras[0], t.id === 'escuro' ? '#1b1016' : '#ffffff').toFixed(2)}`).join(' '));

// ======================== SEÇÕES E BANNERS (Etapa 4) =====================

const secoesTeste = normalizarSecoes([
  { tipo: 'produtos', ativa: false }, { tipo: 'sobre', ativa: true }, { tipo: 'sobre' }, { tipo: 'hacker' },
]);
verificar('Seções: produtos nunca fica desligada', secoesTeste.find((s) => s.tipo === 'produtos').ativa);
verificar('Seções: repetidas e desconhecidas saem, faltantes entram desligadas',
  secoesTeste.length === 5 && secoesTeste[0].tipo === 'produtos' && secoesTeste[1].tipo === 'sobre'
  && secoesTeste.slice(2).every((s) => !s.ativa), secoesTeste.map((s) => `${s.tipo}:${s.ativa}`).join(' '));
verificar('Seções: layout de produtos só aceita grade ou lista',
  normalizarSecoes([{ tipo: 'produtos', layout: 'x' }])[0].layout === 'grade');

verificar('Banners: desligados ou sem imagem não aparecem',
  bannersVisiveis([{ imagem: { url: 'a' } }, { imagem: { url: 'b' }, ativo: false }, { imagem: null }]).length === 1);
verificar('Mover: troca vizinhos e não sai dos limites',
  mover(['a', 'b', 'c'], 0, 1).join() === 'b,a,c' && mover(['a', 'b'], 0, -1).join() === 'a,b');

const redes = redesSociais({ contatoInstagram: '@loja.teste', facebook: 'javascript:alert(1)', tiktok: '@ok_1',
  site: 'http://inseguro.com' });
verificar('Redes: só perfis com caracteres seguros e site https viram link',
  redes.length === 2 && redes[0].href === 'https://www.instagram.com/loja.teste'
  && redes[1].href === 'https://www.tiktok.com/@ok_1', redes.map((r) => r.href).join(' '));
verificar('Contato: WhatsApp inválido não gera link', !itensDeContato({ whatsapp: '119999' }).some((i) => i.rotulo === 'WhatsApp'));

const htmlTeste = htmlSecoes({
  secoes: [{ tipo: 'produtos' }, { tipo: 'sobre', ativa: true }, { tipo: 'banners', ativa: true }],
  descricaoLoja: '<script>x</script>', banners: [],
});
verificar('Seções vazias não aparecem e o texto é escapado',
  !htmlTeste.includes('carrossel') && htmlTeste.includes('&lt;script&gt;') && !htmlTeste.includes('<script>')
  && htmlTeste.indexOf('id="cardapio"') < htmlTeste.indexOf('id="sobre"'));
const htmlLink = htmlSecoes({ secoes: [{ tipo: 'banners', ativa: true }], banners: [
  { imagem: { url: 'x.png' }, textoBotao: 'Ir', linkBotao: 'javascript:alert(1)' }] });
verificar('Banner com link inseguro não ganha botão', !htmlLink.includes('javascript:') && !htmlLink.includes('>Ir<'));

// ================================ SAÍDA ==================================

const falhas = resultados.filter((r) => r.resultado.startsWith('❌')).length;

console.group(`%cTestes do catálogo — ${resultados.length - falhas}/${resultados.length} ok`,
  `color:${falhas ? '#dc2626' : '#16a34a'};font-weight:bold`);
console.table(resultados);
console.log('%cMensagem gerada (cardápio da doceria):', 'font-weight:bold');
console.log(mensagemNan);
console.groupEnd();

export { mensagemBriefing, mensagemNan, resultados };
