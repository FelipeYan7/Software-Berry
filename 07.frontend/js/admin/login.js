/**
 * login.js — tela de acesso ao painel (chegou aqui pelo Easter Egg).
 *
 * Heurística 5: os campos avisam o problema enquanto a pessoa digita.
 * Heurística 9: quando o login falha, a mensagem diz o que fazer, não um
 * código de erro — e o campo de senha ganha foco de volta.
 * Heurística 3: há sempre um caminho visível de volta para a loja.
 */

import { $, escapar } from '../utils/dom.js';
import { store } from '../state/store.js';
import { entrar, estaAutenticado } from './auth.js';
import { navegar } from '../modules/router.js';
import { criarValidador, obrigatorio, minimo, regex } from '../ui/formulario.js';
import { toastSucesso } from '../ui/toast.js';

export function renderizarLogin(container) {
  if (estaAutenticado()) {
    navegar('/admin/produtos', { substituir: true });
    return;
  }

  const config = store.get().config ?? {};

  container.innerHTML = `
    <section class="login">
      <div class="login__caixa">
        <div class="login__marca">
          <span class="login__logo" aria-hidden="true">${config.logo ?? '🔐'}</span>
          <h1 class="login__titulo">Área administrativa</h1>
          <p class="login__subtitulo">
            ${config.nomeLoja ?? 'Minha loja'}${config.assinatura ? ` · ${config.assinatura}` : ''}
          </p>
        </div>

        <div class="alerta alerta--erro" id="loginErro" role="alert" hidden></div>

        <form class="login__form" id="formLogin" novalidate>
          <div class="campo">
            <label class="campo__rotulo" for="email">E-mail</label>
            <input class="entrada" id="email" name="email" type="email" autocomplete="username"
                   autocapitalize="none" spellcheck="false" aria-describedby="erro-email" autofocus />
            <span class="campo__erro" id="erro-email" data-erro="email" hidden></span>
          </div>

          <div class="campo">
            <label class="campo__rotulo" for="senha">Senha</label>
            <div class="entrada-senha">
              <input class="entrada" id="senha" name="senha" type="password"
                     autocomplete="current-password" aria-describedby="erro-senha" />
              <button class="entrada-senha__olho" type="button" id="btnVerSenha"
                      aria-label="Mostrar senha" aria-pressed="false">👁️</button>
            </div>
            <span class="campo__erro" id="erro-senha" data-erro="senha" hidden></span>
          </div>

          <button class="botao botao--primario botao--bloco" type="submit" id="btnEntrar">Entrar</button>
        </form>

        <a class="botao botao--fantasma botao--bloco" href="#/" data-link>← Voltar para a loja</a>
      </div>
    </section>
  `;

  const formulario = $('#formLogin', container);
  const alerta = $('#loginErro', container);
  const botao = $('#btnEntrar', container);
  const campoSenha = $('#senha', container);

  const validador = criarValidador(formulario, {
    email: [obrigatorio('Informe o e-mail.'), regex(/^\S+@\S+\.\S+$/, 'Informe um e-mail válido.')],
    senha: [obrigatorio('Informe a senha.'), minimo(4, 'A senha tem pelo menos 4 caracteres.')],
  });

  $('#btnVerSenha', container).addEventListener('click', (e) => {
    const mostrando = campoSenha.type === 'text';
    campoSenha.type = mostrando ? 'password' : 'text';
    e.currentTarget.setAttribute('aria-pressed', String(!mostrando));
    e.currentTarget.setAttribute('aria-label', mostrando ? 'Mostrar senha' : 'Ocultar senha');
    campoSenha.focus();
  });

  formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    alerta.hidden = true;

    const { valido, valores } = validador.enviar();
    if (!valido) return;

    botao.disabled = true;
    botao.textContent = 'Entrando...';

    try {
      await entrar(valores.email, valores.senha);
      toastSucesso('Bem-vinda de volta!');
      navegar('/admin/produtos', { substituir: true });
    } catch (erro) {
      alerta.innerHTML = `
        <strong>Não conseguimos entrar.</strong>
        ${escapar(erro.message ?? 'Confira o e-mail e a senha e tente de novo.')}
      `;
      alerta.hidden = false;
      campoSenha.value = '';
      campoSenha.focus();
    } finally {
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  });
}
