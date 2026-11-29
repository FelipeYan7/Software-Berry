/**
 * formulario.js — validação em tempo real reutilizável.
 *
 * Heurística 5 (prevenção de erros): o campo avisa enquanto a pessoa digita,
 * antes de ela tentar enviar.
 * Heurística 9 (recuperação): a mensagem é em linguagem simples, fica colada
 * no campo e diz o que fazer — nada de "erro 400".
 *
 * Convenção de marcação esperada:
 *   <input name="nome" aria-describedby="erro-nome" />
 *   <span class="campo__erro" id="erro-nome" data-erro="nome" hidden></span>
 */

import { $$ } from '../utils/dom.js';

/**
 * @param {HTMLFormElement} formulario
 * @param {Object<string, Array<{valida:Function, mensagem:string}>>} regras
 * @param {Object} [opcoes]
 * @param {Function} [opcoes.aoMudar] chamado a cada digitação com (dados, tudoValido)
 */
export function criarValidador(formulario, regras, opcoes = {}) {
  const tocados = new Set();

  function dados() {
    return Object.fromEntries(
      Array.from(new FormData(formulario).entries()).map(([k, v]) => [
        k,
        typeof v === 'string' ? v.trim() : v,
      ])
    );
  }

  function erroDoCampo(nome, valores) {
    const lista = regras[nome] ?? [];
    const falha = lista.find((regra) => !regra.valida(valores[nome] ?? '', valores));
    return falha ? falha.mensagem : null;
  }

  function pintarCampo(nome, mensagem) {
    const entrada = formulario.querySelector(`[name="${nome}"]`);
    const alvo = formulario.querySelector(`[data-erro="${nome}"]`);

    if (alvo) {
      alvo.textContent = mensagem ?? '';
      alvo.hidden = !mensagem;
    }
    if (entrada) {
      entrada.setAttribute('aria-invalid', mensagem ? 'true' : 'false');
      entrada.classList.toggle('entrada--erro', Boolean(mensagem));
    }
  }

  /** Valida tudo. Se `revelarTodos`, marca até os campos ainda não tocados. */
  function validar({ revelarTodos = false } = {}) {
    const valores = dados();
    let primeiroInvalido = null;

    Object.keys(regras).forEach((nome) => {
      const mensagem = erroDoCampo(nome, valores);
      const mostrar = mensagem && (revelarTodos || tocados.has(nome));
      pintarCampo(nome, mostrar ? mensagem : null);
      if (mensagem && !primeiroInvalido) primeiroInvalido = nome;
    });

    return { valido: !primeiroInvalido, valores, primeiroInvalido };
  }

  function focarPrimeiroErro(nome) {
    formulario.querySelector(`[name="${nome}"]`)?.focus();
  }

  formulario.addEventListener('input', (e) => {
    const nome = e.target?.name;
    if (nome) tocados.add(nome);
    const resultado = validar();
    opcoes.aoMudar?.(resultado.valores, resultado.valido);
  });

  // Ao sair do campo, mostra o erro mesmo que a pessoa não tenha digitado nada.
  $$('[name]', formulario).forEach((campo) => {
    campo.addEventListener('blur', () => {
      tocados.add(campo.name);
      validar();
    });
  });

  return {
    dados,
    validar,
    /** Valida revelando tudo e já foca o primeiro problema. */
    enviar() {
      const resultado = validar({ revelarTodos: true });
      if (!resultado.valido) focarPrimeiroErro(resultado.primeiroInvalido);
      return resultado;
    },
    limpar() {
      tocados.clear();
      Object.keys(regras).forEach((nome) => pintarCampo(nome, null));
    },
  };
}

// ------------------------------------------------------- regras prontas

export const obrigatorio = (mensagem = 'Preencha este campo.') => ({
  valida: (valor) => String(valor).length > 0,
  mensagem,
});

export const minimo = (n, mensagem) => ({
  valida: (valor) => String(valor).length === 0 || String(valor).length >= n,
  mensagem: mensagem ?? `Use pelo menos ${n} caracteres.`,
});

export const regex = (expressao, mensagem) => ({
  valida: (valor) => String(valor).length === 0 || expressao.test(String(valor)),
  mensagem,
});

export const numeroMaiorQue = (n, mensagem) => ({
  valida: (valor) => {
    const numero = parseFloat(String(valor).replace(/[^\d,.-]/g, '').replace(',', '.'));
    return Number.isFinite(numero) && numero > n;
  },
  mensagem: mensagem ?? `Informe um número maior que ${n}.`,
});

/** Espelha o contador de caracteres de um campo em um elemento de texto. */
export function ligarContador(campo, alvo, limite) {
  if (!campo || !alvo) return;
  const pintar = () => {
    alvo.textContent = `${campo.value.length}/${limite}`;
    alvo.classList.toggle('contador-chars--cheio', campo.value.length >= limite);
  };
  campo.addEventListener('input', pintar);
  pintar();
}

/** Lê um formulário como objeto simples, já com os textos aparados. */
export const valoresDoForm = (formulario) =>
  Object.fromEntries(
    Array.from(new FormData(formulario).entries()).map(([k, v]) => [
      k,
      typeof v === 'string' ? v.trim() : v,
    ])
  );
