/**
 * imagensDaLoja.js — arrumação das imagens usadas pela aparência da loja.
 *
 * Trocar ou remover o logo, o ícone ou um banner envia/solta imagens, mas o
 * arquivo antigo só deve sumir DEPOIS que a nova configuração foi salva (ou,
 * ao descartar, as imagens enviadas sem salvar). Se uma imagem ainda estiver
 * em uso (por um produto, por exemplo), o servidor recusa a exclusão (409) e
 * ela simplesmente fica.
 */

import { excluirImagem } from '../api/mockApi.js';

/** Ids de todas as imagens referenciadas pela configuração. */
export function idsDaConfig(config = {}) {
  const ids = new Set();
  const somar = (ref) => { if (ref?.id) ids.add(Number(ref.id)); };
  somar(config.identidade?.logoImagem);
  somar(config.identidade?.favicon);
  (config.banners ?? []).forEach((b) => { somar(b.imagem); somar(b.imagemCelular); });
  return ids;
}

/** Exclui do servidor os candidatos que a configuração salva não usa mais. */
export async function excluirNaoUsadas(candidatos, configSalva) {
  const emUso = idsDaConfig(configSalva);
  const soltas = [...new Set(candidatos)].map(Number).filter((id) => id && !emUso.has(id));
  await Promise.allSettled(soltas.map((id) => excluirImagem(id)));
}
