/**
 * Sessão do Escritório Virtual: quem está logado (dono ou pessoa convidada) e com qual token.
 *
 * O token do dono é o MESMO JWT do painel de origem. Por isso ele também é gravado na chave que o
 * painel antigo lê (painel_antigo_token): quando o painel antigo for trazido para dentro do v2,
 * o dono já entra logado nos dois sem digitar a senha de novo.
 */
import type { Ator } from './contrato';

export type TipoSessao = 'dono' | 'pessoa';

const CHAVE_TOKEN = 'escritorio_v2_token';
const CHAVE_TIPO = 'escritorio_v2_tipo';
/** chave que o painel antigo lê. Só o token de dono vai para ela. */
const CHAVE_PAINEL_ANTIGO = 'painel_antigo_token';

/** raiz da API (termina em /api). Sem a variável, cai no mesmo domínio. */
export const URL_API: string = String(import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '');

/** No SSR não existe localStorage: toda leitura passa por aqui para não quebrar o servidor. */
function cofre(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // navegador com armazenamento bloqueado (modo privado restrito)
    return null;
  }
}

export function lerToken(): string | null {
  return cofre()?.getItem(CHAVE_TOKEN) || null;
}

export function lerTipo(): TipoSessao | null {
  const t = cofre()?.getItem(CHAVE_TIPO);
  return t === 'dono' || t === 'pessoa' ? t : null;
}

/** KIT LOCAL: não há login. O escritório roda na máquina do dono e o servidor é o próprio Vite. */
export function temSessao(): boolean {
  return true;
}

function gravar(token: string, tipo: TipoSessao): void {
  const c = cofre();
  if (!c) return;
  c.setItem(CHAVE_TOKEN, token);
  c.setItem(CHAVE_TIPO, tipo);
  if (tipo === 'dono') c.setItem(CHAVE_PAINEL_ANTIGO, token);
  // pessoa convidada nunca pode herdar um token de dono que ficou de outra sessão
  else c.removeItem(CHAVE_PAINEL_ANTIGO);
}

/** Apaga a sessão local. Não chama o servidor (o JWT não tem revogação por endpoint). */
export function limparSessao(): void {
  const c = cofre();
  if (!c) return;
  // só derruba a chave do painel antigo se ela é a nossa (não mexe em login feito por fora)
  if (c.getItem(CHAVE_PAINEL_ANTIGO) === c.getItem(CHAVE_TOKEN)) c.removeItem(CHAVE_PAINEL_ANTIGO);
  c.removeItem(CHAVE_TOKEN);
  c.removeItem(CHAVE_TIPO);
}

/** Sair: limpa e volta para a tela de login com recarga, para zerar a loja em memória. */
export function sair(): void {
  limparSessao();
  irParaEntrar();
}

/** KIT LOCAL: não existe tela de login; "sair" só recarrega. */
export function irParaEntrar(): void {
  if (typeof window === 'undefined') return;
  window.location.reload();
}

/** Extrai a mensagem de erro que o NestJS devolve ({ message: string | string[] }). */
export async function mensagemDoServidor(resposta: Response, padrao: string): Promise<string> {
  try {
    const corpo = (await resposta.json()) as { message?: string | string[]; error?: string };
    const m = Array.isArray(corpo.message) ? corpo.message.join('. ') : corpo.message;
    return m || corpo.error || padrao;
  } catch {
    return padrao;
  }
}

async function postar(caminho: string, corpo: unknown): Promise<Response> {
  try {
    return await fetch(URL_API + caminho, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error('Não foi possível falar com o servidor. Confira a conexão e tente de novo.');
  }
}

interface UsuarioPainel { sub: number; email: string; name: string; role: string | null; isOwner: boolean }

/**
 * Login do dono: mesmo endpoint do painel antigo. Quem tem conta no painel de origem mas não é dono
 * é recusado AQUI, antes de gravar o token, para não ficar com uma sessão que só toma 403.
 */
export async function entrarDono(email: string, senha: string): Promise<Ator> {
  const r = await postar('/auth/login', { email: email.trim(), password: senha });
  if (!r.ok) throw new Error(await mensagemDoServidor(r, 'E-mail ou senha incorretos.'));
  const dados = (await r.json()) as { token?: string; user?: UsuarioPainel };
  if (!dados.token || !dados.user) throw new Error('O servidor respondeu sem o token de acesso.');
  if (dados.user.isOwner !== true) {
    throw new Error('Esta conta não é a do dono. Se você foi convidado, use a aba Pessoa convidada.');
  }
  gravar(dados.token, 'dono');
  return { tipo: 'dono', nome: dados.user.name, email: dados.user.email };
}

/** Login de pessoa convidada (Controle de acesso). O token dela só abre as rotas do escritório. */
export async function entrarPessoa(email: string, senha: string): Promise<Ator> {
  const r = await postar('/escritorio/auth/pessoa', { email: email.trim(), senha });
  if (!r.ok) throw new Error(await mensagemDoServidor(r, 'E-mail ou senha incorretos.'));
  const dados = (await r.json()) as { token?: string; ator?: Ator };
  if (!dados.token || !dados.ator) throw new Error('O servidor respondeu sem o token de acesso.');
  gravar(dados.token, 'pessoa');
  return dados.ator;
}
