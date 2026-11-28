/**
 * Como um evento do pulso muda o estado na tela, sem esperar a releitura de /estado.
 * É otimista de propósito: o balão e o boneco reagem na hora. A verdade continua sendo o servidor,
 * por isso os eventos que encerram trabalho pedem uma releitura logo em seguida (pedeReleitura).
 * Funções puras: recebem o estado e devolvem outro, nunca alteram o que receberam.
 */
import type { AgenteResumo, EstadoAgente, EstadoEscritorio, Evento, Pulso, TipoEvento } from './contrato';

function texto(v: unknown): string | null { return typeof v === 'string' && v.trim() ? v : null; }
function numero(v: unknown): number | null { return typeof v === 'number' && Number.isFinite(v) ? v : null; }

function trocarAgente(e: EstadoEscritorio, chave: string | null, mudar: (a: AgenteResumo) => AgenteResumo): EstadoEscritorio {
  if (!chave) return e;
  let mudou = false;
  const agentes = e.agentes.map((a) => {
    if (a.chave !== chave) return a;
    const novo = mudar(a);
    if (novo !== a) mudou = true;
    return novo;
  });
  return mudou ? { ...e, agentes } : e;
}

function contar(e: EstadoEscritorio, campo: keyof EstadoEscritorio['contadores'], delta: number): EstadoEscritorio {
  return { ...e, contadores: { ...e.contadores, [campo]: Math.max(0, e.contadores[campo] + delta) } };
}

/** Reunião e convivência mandam mais que o trabalho: quem está nelas não troca de estado por evento de demanda. */
function preso(a: AgenteResumo): boolean { return a.estado === 'reuniao' || a.estado === 'convivencia'; }

export function aplicarEvento(e: EstadoEscritorio, ev: Evento): EstadoEscritorio {
  const chave = ev.agente_chave;
  switch (ev.tipo) {
    case 'demanda.criada':
      return contar(e, 'demandas_abertas', 1);
    case 'demanda.iniciada':
    case 'demanda.progresso':
      return trocarAgente(e, chave, (a) => preso(a) ? a : {
        ...a,
        estado: 'trabalhando',
        // no início vale o título da demanda. No progresso, a frase do que está fazendo agora.
        atividade: (ev.tipo === 'demanda.iniciada' ? texto(ev.dados.titulo) : null) ?? ev.texto ?? a.atividade,
        demanda_id: numero(ev.dados.demanda_id) ?? a.demanda_id,
      });
    case 'demanda.concluida':
    case 'demanda.falhou':
    case 'demanda.aguardando': {
      const semTrabalho = trocarAgente(e, chave, (a) => a.estado === 'trabalhando' ? { ...a, estado: 'livre', atividade: null, demanda_id: null } : a);
      return ev.tipo === 'demanda.aguardando' ? semTrabalho : contar(semTrabalho, 'demandas_abertas', -1);
    }
    case 'conversa.digitando':
      return trocarAgente(e, chave, (a) => preso(a) || a.estado === 'trabalhando' ? a : { ...a, estado: 'conversando', atividade: ev.texto || 'respondendo' });
    case 'conversa.mensagem':
      return trocarAgente(e, chave, (a) => a.estado === 'conversando' ? { ...a, estado: 'livre', atividade: null } : a);
    case 'reuniao.fala':
      return e.reuniao && chave ? { ...e, reuniao: { ...e.reuniao, falando_chave: chave } } : e;
    case 'arquivo.salvo':
      return contar(e, 'arquivos', 1);
    case 'projeto.criado':
      return contar(e, 'projetos', 1);
    case 'integracao.criada':
      return contar(e, 'integracoes', 1);
    case 'rotina.criada':
      return contar(e, 'rotinas_ativas', 1);
    default:
      return e;
  }
}

const RELER: ReadonlySet<TipoEvento> = new Set<TipoEvento>([
  'demanda.concluida', 'demanda.falhou', 'demanda.aguardando', 'demanda.roteada', 'demanda.repassada', 'demanda.rh', 'demanda.retomada',
  'conversa.mensagem', 'reuniao.convocada', 'reuniao.encerrada', 'convivencia.inicio', 'convivencia.fim',
  'setor.atualizado', 'agente.atualizado', 'memoria.registrada',
]);

/** Eventos depois dos quais o palpite local pode estar errado (o agente pode ter outra demanda na fila). */
export function pedeReleitura(ev: Evento): boolean { return RELER.has(ev.tipo); }

/** Marca quem entrou e solta quem saiu de um estado coletivo (reunião ou roda de convivência). */
function coletivo(agentes: AgenteResumo[], dentro: ReadonlySet<string>, alvo: EstadoAgente, atividade: string): AgenteResumo[] {
  let mudou = false;
  const lista = agentes.map((a) => {
    if (dentro.has(a.chave)) {
      if (a.estado === alvo) return a;
      // reunião passa por cima de convivência, nunca o contrário
      if (alvo === 'convivencia' && a.estado !== 'livre') return a;
      mudou = true;
      return { ...a, estado: alvo, atividade };
    }
    if (a.estado === alvo) { mudou = true; return { ...a, estado: 'livre' as EstadoAgente, atividade: null }; }
    return a;
  });
  return mudou ? lista : agentes;
}

/** Aplica a parte do pulso que não é evento: motor, reunião, convivência, não lidas e cursor. */
export function aplicarPulso(e: EstadoEscritorio, p: Pulso, cursor: number): EstadoEscritorio {
  const naReuniao = new Set(p.reuniao && p.reuniao.status !== 'concluida' ? p.reuniao.participantes : []);
  const naRoda = new Set(p.convivencia.ativa ? p.convivencia.participantes : []);
  let agentes = coletivo(e.agentes, naReuniao, 'reuniao', p.reuniao?.pauta ?? 'em reunião');
  agentes = coletivo(agentes, naRoda, 'convivencia', 'na roda de convivência');
  // o pulso chega a cada 2 segundos quase sempre igual. Manter a MESMA referência quando nada mudou
  // evita redesenhar a tela inteira à toa.
  const motor = igual(e.motor, p.motor) ? e.motor : p.motor;
  const reuniao = igual(e.reuniao, p.reuniao) ? e.reuniao : p.reuniao;
  const convivencia = igual(e.convivencia, p.convivencia) ? e.convivencia : p.convivencia;
  const contadores = e.contadores.nao_lidas === p.nao_lidas ? e.contadores : { ...e.contadores, nao_lidas: p.nao_lidas };
  if (agentes === e.agentes && motor === e.motor && reuniao === e.reuniao && convivencia === e.convivencia && contadores === e.contadores && cursor === e.cursor) return e;
  return { ...e, agentes, motor, reuniao, convivencia, contadores, cursor };
}

/** Comparação por conteúdo, suficiente para objetos pequenos vindos de JSON. */
function igual(a: unknown, b: unknown): boolean { return a === b || JSON.stringify(a) === JSON.stringify(b); }
