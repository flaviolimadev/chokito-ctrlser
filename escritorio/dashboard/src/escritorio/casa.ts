/**
 * A cena nesta casa só mostra. Quem trabalha é o Claude Code no terminal, e o servidor local
 * (escritorio/servidor/api.mjs) só responde leitura: toda escrita volta com o aviso de que o pedido
 * se faz no terminal.
 *
 * Com SO_LEITURA ligado saem da tela as abas, os botões e os formulários que dependem de escrita
 * ou de dado que aqui não existe (demandas, reuniões, automações, chat, convivência).
 * As abas e telas de produto de terceiros (finanças, infraestrutura, storage, telão) não existem
 * mais neste código: foram removidas do kit.
 */
import type { Aba } from './loja';

export const SO_LEITURA: boolean = true;

/** abas do painel que funcionam só com dado local. */
export const ABAS_LOCAIS: readonly Aba[] = ['setores', 'memoria', 'registro'];
