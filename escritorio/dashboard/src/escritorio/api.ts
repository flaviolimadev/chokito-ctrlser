/**
 * Cliente HTTP tipado do Escritório Virtual: uma função por rota da seção 4 do contrato.
 * Nenhuma tela chama fetch direto. Assim o 401, a mensagem de erro e o modo de desenvolvimento
 * (mock) ficam em um lugar só.
 */
import type {
  AgenteFicha, Arquivo, Ator, Canal, ConversaResumo, Convivencia, Demanda, DemandaDetalhe,
  EscopoMemoria, EstadoEscritorio, Evento, GrafoMemoria,
  Memoria, Mensagem, Modelo, Perfil, Projeto, Pulso,
  Reuniao, Rotina, Setor, TipoArquivo, TipoMemoria,
} from './contrato';
import { URL_API, irParaEntrar, lerToken, limparSessao, mensagemDoServidor } from './sessao';

type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
type Consulta = Record<string, string | number | boolean | null | undefined>;

/** Substituto usado só em desenvolvimento (mock.ts). Em produção fica sempre null. */
export type Interceptador = (metodo: Metodo, caminho: string, corpo: unknown) => Promise<unknown>;
let interceptador: Interceptador | null = null;
let preparo: Promise<void> | null = null;

/**
 * KIT LOCAL: não há mock. As rotas /api/escritorio/* são respondidas pelo servidor local
 * (escritorio/servidor/api.mjs, montado dentro do Vite) a partir dos arquivos do kit.
 */
function preparar(): Promise<void> {
  if (!preparo) preparo = Promise.resolve();
  return preparo;
}

/** Mantido por compatibilidade com o código do painel de origem: no kit não existe modo simulação. */
export function emMock(): boolean {
  return false;
}

function montarConsulta(q?: Consulta): string {
  if (!q) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

async function pedir<T>(metodo: Metodo, caminho: string, corpo?: unknown, consulta?: Consulta): Promise<T> {
  await preparar();
  const rota = caminho + montarConsulta(consulta);
  if (interceptador) return (await interceptador(metodo, rota, corpo)) as T;

  const cabecalhos: Record<string, string> = {};
  const token = lerToken();
  if (token) cabecalhos.Authorization = `Bearer ${token}`;
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';

  let r: Response;
  try {
    r = await fetch(`${URL_API}/escritorio${rota}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new Error('Sem conexão com o servidor.');
  }

  if (r.status === 401) {
    // token vencido ou revogado: não adianta insistir, volta para o login
    limparSessao();
    irParaEntrar();
    throw new Error('Sessão encerrada. Entre de novo.');
  }
  if (!r.ok) {
    const padrao = r.status === 403 ? 'Você não tem permissão para isso.'
      : r.status === 404 ? 'Não encontrado.'
      : r.status === 503 ? 'O escritório está desligado.'
      : `O servidor respondeu com erro (${r.status}).`;
    throw new Error(await mensagemDoServidor(r, padrao));
  }
  if (r.status === 204) return undefined as T;
  const texto = await r.text();
  return (texto ? JSON.parse(texto) : undefined) as T;
}

const get = <T>(c: string, q?: Consulta) => pedir<T>('GET', c, undefined, q);
const post = <T>(c: string, corpo?: unknown) => pedir<T>('POST', c, corpo ?? {});
const patch = <T>(c: string, corpo: unknown) => pedir<T>('PATCH', c, corpo);
const put = <T>(c: string, corpo: unknown) => pedir<T>('PUT', c, corpo);
const del = <T = { ok: boolean }>(c: string) => pedir<T>('DELETE', c);
const e = encodeURIComponent;

/* ───────── formatos de entrada (o que cada rota aceita) ───────── */

export interface NovoSetor { nome: string; descricao: string; cor?: string }
export interface NovoAgente {
  setor_chave: string; nome?: string; cargo: string; personalidade?: string; instrucoes?: string;
  habilidades?: string[]; perfil?: Perfil; modelo?: Modelo; chefe_chave?: string | null; genero?: 'f' | 'm';
}
export type EdicaoAgente = Partial<NovoAgente> & { bio?: string; o_que_faz?: string };
export interface NovaMemoria { escopo: EscopoMemoria; alvo_chave?: string | null; tipo: TipoMemoria; titulo?: string; texto: string }
export interface NovaDemanda { titulo?: string; descricao: string; setor_chave?: string; agente_chave?: string; projeto_id?: number; prioridade?: number }
export interface NovaReuniao { pauta: string; tipo?: Reuniao['tipo']; escopo?: string; participantes?: string[] }
export type NovaRotina = Pick<Rotina, 'titulo' | 'instrucao' | 'tipo'> & Partial<Pick<Rotina, 'setor_chave' | 'agente_chave' | 'projeto_id' | 'horario' | 'dias_semana' | 'data_unica' | 'intervalo_min' | 'ativo'>>;
export interface NovoArquivo { nome: string; tipo?: TipoArquivo; mime?: string; pasta?: string; projeto_id?: number; conteudo?: string; base64?: string }
export type NovoProjeto = Pick<Projeto, 'nome'> & Partial<Pick<Projeto, 'descricao' | 'status' | 'dominio' | 'repositorio' | 'painel' | 'admin_url' | 'cor' | 'setores' | 'responsavel_chave'>>;
export interface SaudeProjeto { ok: boolean; status: number | null; ms: number | null; em: string }

export const api = {
  /* 4.2 estado e pulso */
  estado: () => get<EstadoEscritorio>('/estado'),
  pulso: (desde: number) => get<Pulso>('/pulso', { desde }),
  registro: (f?: { limite?: number; agente?: string; setor?: string }) => get<Evento[]>('/registro', f),
  interruptor: {
    ler: () => get<{ ligado: boolean }>('/interruptor'),
    definir: (ligado: boolean) => put<{ ligado: boolean }>('/interruptor', { ligado }),
  },

  /* 4.3 elenco e memória */
  setores: {
    criar: (d: NovoSetor) => post<Setor>('/setores', d),
    editar: (chave: string, d: Partial<Pick<Setor, 'nome' | 'descricao' | 'cor' | 'ordem' | 'ativo'>>) => patch<Setor>(`/setores/${e(chave)}`, d),
    remover: (chave: string) => del(`/setores/${e(chave)}`),
  },
  agente: (chave: string) => get<AgenteFicha>(`/agentes/${e(chave)}`),
  agentes: {
    ficha: (chave: string) => get<AgenteFicha>(`/agentes/${e(chave)}`),
    contratar: (d: NovoAgente) => post<AgenteFicha>('/agentes', d),
    editar: (chave: string, d: EdicaoAgente) => patch<AgenteFicha>(`/agentes/${e(chave)}`, d),
    demitir: (chave: string) => del(`/agentes/${e(chave)}`),
  },
  memorias: {
    listar: (f?: { escopo?: EscopoMemoria; alvo?: string; tipo?: TipoMemoria; busca?: string }) => get<Memoria[]>('/memorias', f),
    criar: (d: NovaMemoria) => post<Memoria>('/memorias', d),
    editar: (id: number, d: { texto?: string; titulo?: string; ativo?: boolean }) => patch<Memoria>(`/memorias/${id}`, d),
    remover: (id: number) => del(`/memorias/${id}`),
    grafo: () => get<GrafoMemoria>('/memorias/grafo'),
    melhorias: () => get<Memoria[]>('/memorias/melhorias'),
  },

  /* 4.4 demandas, conversas, reuniões, rotinas */
  demandas: {
    listar: (f?: { status?: string; setor?: string; agente?: string; projeto?: number; limite?: number }) => get<Demanda[]>('/demandas', f),
    detalhe: (id: number) => get<DemandaDetalhe>(`/demandas/${id}`),
    criar: (d: NovaDemanda) => post<Demanda>('/demandas', d),
    editar: (id: number, d: { agente_chave?: string; setor_chave?: string; status?: 'cancelada' | 'fila' }) => patch<Demanda>(`/demandas/${id}`, d),
    comentar: (id: number, texto: string) => post<{ ok: boolean }>(`/demandas/${id}/comentario`, { texto }),
  },
  conversas: {
    listar: () => get<ConversaResumo[]>('/conversas'),
    abrir: (canal: Canal, alvo_chave?: string | null) => post<{ conversa: ConversaResumo; mensagens: Mensagem[] }>('/conversas/abrir', { canal, alvo_chave: alvo_chave ?? undefined }),
    mensagens: (id: number, desde?: number) => get<Mensagem[]>(`/conversas/${id}/mensagens`, { desde }),
    enviar: (id: number, texto: string) => post<{ mensagem: Mensagem; resposta: Mensagem | null }>(`/conversas/${id}/mensagens`, { texto }),
  },
  reunioes: {
    listar: (limite?: number) => get<Reuniao[]>('/reunioes', { limite }),
    convocar: (d: NovaReuniao) => post<Reuniao>('/reunioes', d),
    encerrar: (id: number) => post<Reuniao>(`/reunioes/${id}/encerrar`),
  },
  rotinas: {
    listar: () => get<Rotina[]>('/rotinas'),
    criar: (d: NovaRotina) => post<Rotina>('/rotinas', d),
    editar: (id: number, d: Partial<NovaRotina>) => patch<Rotina>(`/rotinas/${id}`, d),
    remover: (id: number) => del(`/rotinas/${id}`),
    executar: (id: number) => post<{ ok: boolean; demanda_id?: number }>(`/rotinas/${id}/executar`),
  },

  /* 4.6 integrações e arquivos */
  arquivos: {
    listar: (f?: { pasta?: string; tipo?: TipoArquivo; projeto?: number; busca?: string; limite?: number }) => get<Arquivo[]>('/arquivos', f),
    pastas: () => get<{ pasta: string; rotulo: string; quantidade: number }[]>('/arquivos/pastas'),
    enviar: (d: NovoArquivo) => post<Arquivo>('/arquivos', d),
    conteudo: (id: number) => get<{ texto?: string; url?: string }>(`/arquivos/${id}/conteudo`),
    remover: (id: number) => del(`/arquivos/${id}`),
  },

  /* 4.7 controle de acesso */

  /* 4.8 projetos e convivência */
  projetos: {
    listar: () => get<Projeto[]>('/projetos'),
    criar: (d: NovoProjeto) => post<Projeto>('/projetos', d),
    editar: (id: number, d: Partial<NovoProjeto>) => patch<Projeto>(`/projetos/${id}`, d),
    remover: (id: number) => del(`/projetos/${id}`),
    saude: (id: number) => get<SaudeProjeto>(`/projetos/${id}/saude`),
  },
  convivencia: {
    ler: () => get<Convivencia>('/convivencia'),
    definir: (d: Partial<Pick<Convivencia, 'tema' | 'banner' | 'hora'>>) => put<Convivencia>('/convivencia', d),
    rodar: () => post<{ ok: boolean; grupos?: number }>('/convivencia/rodar'),
  },
};

export type Api = typeof api;
export type { Ator };
