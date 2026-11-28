/**
 * CONTRATO do Escritório Virtual · os formatos que trafegam entre servidor, motor local e front.
 *
 * Este arquivo é a língua comum. O servidor (api do painel de origem) devolve exatamente
 * estes formatos; o front e o motor consomem. Mudou aqui, muda nos três lados.
 *
 * Convenções:
 * - chave = identificador de texto estável (setor, agente, integração). id = número do banco.
 * - datas chegam como texto que `new Date(x)` entende.
 * - nada de dinheiro em ponto flutuante vindo do front: o servidor calcula e entrega pronto.
 */

/* ───────────────────────────── quem está usando ───────────────────────────── */

export type Permissao = 'instruir' | 'reunioes' | 'rh' | 'conversar';

export type Ator =
  | { tipo: 'dono'; nome: string; email: string }
  | { tipo: 'pessoa'; id: number; nome: string; email: string; setores: string[]; projetos: number[]; permissoes: Permissao[] };

/* ───────────────────────────── setores e agentes ───────────────────────────── */

export type TipoSetor = 'setor' | 'sala';
/** comportamento próprio da sala. null = setor comum. */
export type Especial =
  | 'auditorio' | 'dono'
  | 'convivencia' | 'copa' | 'rh' | 'automacoes';

export interface Setor {
  chave: string;
  nome: string;
  descricao: string;
  tipo: TipoSetor;
  especial: Especial | null;
  /** chave da arte da sala em arte.gen.json (salas). */
  arte: string | null;
  cor: string;
  tamanho: 'p' | 'm' | 'g';
  ordem: number;
  lider_chave: string | null;
  ativo: boolean;
  origem: 'semente' | 'rh' | 'dono';
}

export type Perfil = 'pensador' | 'pesquisador' | 'criador' | 'executor' | 'diretor';
export type Modelo = 'haiku' | 'sonnet' | 'opus';

/**
 * O que o agente está fazendo AGORA, derivado de fato real no servidor:
 * livre (sem nada) · trabalhando (demanda em andamento) · conversando (respondendo no chat)
 * · reuniao (convocado) · convivencia (na roda de convivência) · rh (sendo criado ou criando).
 */
export type EstadoAgente = 'livre' | 'trabalhando' | 'conversando' | 'reuniao' | 'convivencia';

export interface AgenteResumo {
  chave: string;
  setor_chave: string;
  nome: string;
  cargo: string;
  lider: boolean;
  chefe_chave: string | null;
  perfil: Perfil;
  modelo: Modelo;
  genero: 'f' | 'm';
  /** chave da arte (retrato e boneco) em arte.gen.json. */
  arte: string | null;
  origem: 'semente' | 'rh' | 'dono';
  status: 'ativo' | 'inativo';
  /** frases de bastidor (balão ambiente quando está livre na mesa). */
  frases: string[];
  estado: EstadoAgente;
  /** texto curto do que faz agora (título da demanda, "respondendo o dono"...). null se livre. */
  atividade: string | null;
  demanda_id: number | null;
}

export interface AgenteFicha extends AgenteResumo {
  personalidade: string;
  bio: string;
  o_que_faz: string;
  instrucoes: string;
  habilidades: string[];
  /** nome do subagente real no Claude Code, quando existe. */
  agente_claude: string | null;
  setor_nome: string;
  chefe_nome: string | null;
  subordinados: { chave: string; nome: string; cargo: string }[];
  memorias: Memoria[];
  registro: Evento[];
  demandas: Demanda[];
  contadores: { memorias: number; demandas_abertas: number; demandas_concluidas: number; mensagens: number };
  conversa_id: number | null;
}

/* ───────────────────────────── memória ───────────────────────────── */

export type EscopoMemoria = 'agente' | 'setor' | 'empresa';
export type TipoMemoria = 'instrucao' | 'aprendizado' | 'fato' | 'melhoria';

export interface Memoria {
  id: number;
  escopo: EscopoMemoria;
  alvo_chave: string | null;
  tipo: TipoMemoria;
  titulo: string;
  texto: string;
  origem: 'dono' | 'conversa' | 'reuniao' | 'convivencia' | 'execucao' | 'sistema';
  autor: string | null;
  ativo: boolean;
  criado_em: string;
}

export interface GrafoMemoria {
  nos: { id: string; tipo: 'agente' | 'setor' | 'memoria' | 'empresa'; rotulo: string; cor?: string; peso: number }[];
  elos: { de: string; para: string; tipo: string }[];
}

/* ───────────────────────────── demandas ───────────────────────────── */

export type StatusDemanda = 'nova' | 'triagem' | 'fila' | 'andamento' | 'aguardando' | 'concluida' | 'falhou' | 'cancelada';

export interface Demanda {
  id: number;
  titulo: string;
  descricao: string;
  origem: 'painel' | 'chat' | 'reuniao' | 'rotina' | 'claude-code' | 'agente';
  status: StatusDemanda;
  prioridade: number;
  setor_chave: string | null;
  agente_chave: string | null;
  projeto_id: number | null;
  pai_id: number | null;
  reuniao_id: number | null;
  rotina_id: number | null;
  solicitante_nome: string | null;
  resultado: string | null;
  criado_em: string;
  iniciado_em: string | null;
  concluido_em: string | null;
}

export interface DemandaDetalhe extends Demanda {
  eventos: Evento[];
  arquivos: Arquivo[];
  filhas: Demanda[];
}

/* ───────────────────────────── conversas ───────────────────────────── */

export type Canal = 'agente' | 'diretor' | 'claude-code' | 'auditorio' | 'sala-dono';

export interface Mensagem {
  id: number;
  conversa_id: number;
  autor_tipo: 'dono' | 'pessoa' | 'agente' | 'sistema';
  autor_chave: string | null;
  autor_nome: string | null;
  texto: string;
  anexos: { arquivo_id: number; nome: string; tipo: string }[];
  /** pendente = o motor ainda está escrevendo (texto pode vir parcial). */
  estado: 'ok' | 'pendente' | 'erro';
  criado_em: string;
}

export interface ConversaResumo {
  id: number;
  canal: Canal;
  alvo_chave: string | null;
  titulo: string;
  reuniao_id: number | null;
  ultima: { texto: string; autor_tipo: Mensagem['autor_tipo']; criado_em: string } | null;
  nao_lidas: number;
}

/* ───────────────────────────── reuniões ───────────────────────────── */

export interface Reuniao {
  id: number;
  pauta: string;
  tipo: 'auditorio' | 'sala-dono';
  escopo: string;
  participantes: string[];
  status: 'andamento' | 'encerrando' | 'concluida';
  ata: string | null;
  origem: string;
  conversa_id: number | null;
  /** quem está no púlpito agora. */
  falando_chave: string | null;
  iniciada_em: string;
  encerrada_em: string | null;
}

/* ───────────────────────────── rotinas ───────────────────────────── */

export interface Rotina {
  id: number;
  titulo: string;
  instrucao: string;
  setor_chave: string | null;
  agente_chave: string | null;
  projeto_id: number | null;
  tipo: 'unica' | 'diaria' | 'semanal' | 'intervalo';
  /** "HH:MM" no fuso da cena. */
  horario: string | null;
  /** 1 = segunda ... 7 = domingo. */
  dias_semana: number[];
  data_unica: string | null;
  intervalo_min: number | null;
  proxima_em: string | null;
  ultima_em: string | null;
  execucoes: number;
  ativo: boolean;
  criado_por: string | null;
}

/* ───────────────────────────── arquivos ───────────────────────────── */

export type TipoArquivo = 'imagem' | 'video' | 'doc' | 'codigo' | 'audio' | 'outro';

export interface Arquivo {
  id: number;
  nome: string;
  tipo: TipoArquivo;
  mime: string;
  tamanho: number;
  pasta: string;
  projeto_id: number | null;
  setor_chave: string | null;
  agente_chave: string | null;
  demanda_id: number | null;
  criado_por: string | null;
  criado_em: string;
}

/* ───────────────────────────── projetos ───────────────────────────── */

export interface Projeto {
  id: number;
  nome: string;
  descricao: string;
  status: 'ativo' | 'inativo' | 'incubando';
  /** conexão do painel de origem, quando o projeto tem banco ligado. */
  project_id: number | null;
  dominio: string | null;
  repositorio: string | null;
  painel: string | null;
  admin_url: string | null;
  cor: string | null;
  setores: string[];
  responsavel_chave: string | null;
  arquivos: number;
  demandas_abertas: number;
}

/* ───────────────────────────── eventos e pulso ───────────────────────────── */

export type TipoEvento =
  | 'demanda.criada' | 'demanda.triagem' | 'demanda.roteada' | 'demanda.rh' | 'demanda.iniciada'
  | 'demanda.progresso' | 'demanda.repassada' | 'demanda.concluida' | 'demanda.falhou' | 'demanda.aguardando' | 'demanda.retomada'
  | 'setor.criado' | 'setor.atualizado' | 'setor.removido'
  | 'agente.contratado' | 'agente.atualizado' | 'agente.movido' | 'agente.demitido'
  | 'memoria.registrada'
  | 'conversa.mensagem' | 'conversa.digitando'
  | 'reuniao.convocada' | 'reuniao.fala' | 'reuniao.encerrando' | 'reuniao.encerrada'
  | 'convivencia.inicio' | 'convivencia.fala' | 'convivencia.fim' | 'convivencia.tema'
  | 'arquivo.salvo' | 'rotina.criada' | 'rotina.disparada'
  | 'integracao.criada' | 'integracao.usada'
  | 'pessoa.acesso'
  | 'projeto.criado' | 'projeto.atualizado'
  | 'claude.subagente'
  | 'motor.online' | 'motor.offline'
  | 'sistema.aviso';

export interface Evento {
  id: number;
  tipo: TipoEvento;
  agente_chave: string | null;
  setor_chave: string | null;
  /** frase pronta para o Registro e para o balão, em português, sem travessão. */
  texto: string;
  dados: Record<string, unknown>;
  criado_em: string;
}

export interface MotorStatus {
  online: boolean;
  ultimo_contato: string | null;
  host: string | null;
  versao: string | null;
  executando: number;
  pendentes: number;
  /** true quando existe token de motor criado. */
  configurado: boolean;
}

export interface Convivencia {
  tema: 'sem-tema' | 'natal' | 'ano-novo' | 'carnaval' | 'pascoa' | 'festa-junina' | 'halloween' | 'aniversario';
  banner: string;
  /** "HH:MM" da roda diária dos ociosos. */
  hora: string;
  ativa: boolean;
  /** quem está na roda agora. */
  participantes: string[];
}

export interface EstadoEscritorio {
  /** nome do escritório, de config.json. */
  nome?: string;
  ator: Ator;
  /** interruptor geral do escritório. Desligado = nada novo é processado. */
  ligado: boolean;
  motor: MotorStatus;
  setores: Setor[];
  agentes: AgenteResumo[];
  reuniao: Reuniao | null;
  convivencia: Convivencia;
  contadores: { demandas_abertas: number; rotinas_ativas: number; arquivos: number; projetos: number; integracoes: number; pessoas: number; nao_lidas: number; melhorias: number };
  /** id do último evento. O front pede o pulso a partir daqui. */
  cursor: number;
  agora: string;
}

export interface Pulso {
  cursor: number;
  eventos: Evento[];
  motor: MotorStatus;
  reuniao: Reuniao | null;
  convivencia: Convivencia;
  nao_lidas: number;
  /** mudou o conjunto de setores ou agentes: o front deve reler /estado. */
  recarregar: boolean;
}

/* ───────────────────────────── arte ───────────────────────────── */

export interface ArteSala { src: string; w: number; h: number; frente: { x: number; y: number }; esquerda: { x: number; y: number }; direita: { x: number; y: number } }
export interface ArteSprite { src: string; w: number; h: number; pe: { x: number; y: number } }
export interface ArteRetrato { src: string; w: number; h: number }
export interface ManifestoArte {
  retratos: Record<string, ArteRetrato>;
  sprites: Record<string, ArteSprite>;
  salas: Record<string, ArteSala>;
  props: Record<string, ArteSprite>;
}
