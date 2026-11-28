/**
 * Cena · como cada EVENTO real vira um momento animado.
 *
 * Separado da simulação porque é a parte que cresce: evento novo no contrato entra aqui, sem tocar
 * no laço de movimento. Todo evento vira no máximo uma "missão" (ir a uma sala, ficar um pouco,
 * voltar) ou um balão temporário. Nada aqui inventa fato: o texto do balão é o texto do evento.
 */
import type { EstadoEscritorio, Evento } from '../contrato';
import type { Mundo } from './mundo';
import { loteEspecial, type Boneco, type Missao, type Simulacao, type TipoBalao } from './simulacao';

function texto(v: unknown): string | null { return typeof v === 'string' && v.trim() ? v.trim() : null; }

function missao(b: Boneco | undefined, sala: string | null | undefined, ficar: number, balao: string | null, tipoBalao: TipoBalao = 'escuro'): void {
  if (!b || !sala) return;
  // fila curta: três eventos seguidos não podem virar um agente andando o dia inteiro
  if (b.missoes.length >= 2) return;
  const m: Missao = { sala, ficar, balao, tipoBalao, chegou: null };
  b.missoes.push(m);
}

/** o boneco do Diretor Geral (perfil diretor; cai na chave "diretor" se o perfil não vier). */
function diretor(sim: Simulacao, estado: EstadoEscritorio): Boneco | undefined {
  const a = estado.agentes.find((x) => x.perfil === 'diretor') ?? estado.agentes.find((x) => x.chave === 'diretor');
  return a ? sim.bonecos.get(a.chave) : undefined;
}

export function aplicarEvento(sim: Simulacao, mundo: Mundo, estado: EstadoEscritorio, e: Evento, agora: number): void {
  const b = e.agente_chave ? sim.bonecos.get(e.agente_chave) : undefined;
  const d = e.dados ?? {};
  switch (e.tipo) {
    case 'demanda.roteada':
      // o Diretor leva a demanda em mãos até o setor dono e volta
      if (e.setor_chave && mundo.lotes.has(e.setor_chave)) missao(diretor(sim, estado), e.setor_chave, 2600, e.texto);
      break;
    case 'demanda.rh':
      missao(diretor(sim, estado), loteEspecial(mundo, 'rh')?.chave, 2600, e.texto);
      break;
    case 'demanda.repassada': {
      const para = texto(d.para_setor) ?? texto(d.setor_destino) ?? texto(d.destino_setor) ?? texto(d.para) ?? e.setor_chave;
      const origem = estado.agentes.find((a) => a.chave === e.agente_chave)?.setor_chave;
      if (para && para !== origem) missao(b, para, 2600, e.texto);
      break;
    }
    case 'claude.subagente': {
      if (!e.agente_chave) break;
      if (d.fim === true || d.status === 'fim') { sim.subagentes.delete(e.agente_chave); break; }
      const nome = texto(d.subagente) ?? texto(d.nome) ?? texto(d.descricao) ?? e.texto;
      const dur = typeof d.duracao_ms === 'number' ? d.duracao_ms : 20000;
      sim.subagentes.set(e.agente_chave, { texto: 'no Claude Code: ' + nome, ate: agora + dur });
      break;
    }
    case 'reuniao.fala':
      if (e.agente_chave) sim.falas.set(e.agente_chave, { texto: texto(d.texto) ?? e.texto, ate: agora + 9000 });
      break;
    case 'convivencia.fala':
      if (b) b.frase = { texto: texto(d.texto) ?? e.texto, ate: agora + 6500 };
      break;
    case 'conversa.digitando':
      if (e.agente_chave) sim.digitando.set(e.agente_chave, agora + 4500);
      break;
    case 'conversa.mensagem':
      // respondeu: some o "digitando"
      if (e.agente_chave) sim.digitando.delete(e.agente_chave);
      break;
    case 'reuniao.encerrada':
      sim.falas.clear();
      break;
    default:
      // setor.criado e agente.contratado não precisam de código aqui: o mundo dá o lote novo e a
      // sincronização faz o contratado nascer no RH e andar até a sala.
      break;
  }
}
