/**
 * Sincronia de uma conversa aberta: abre, busca só o que é novo a cada 1,5s e envia.
 * Fica fora do componente para a tela cuidar só de desenhar e rolar.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { Canal, ConversaResumo, Mensagem } from '../contrato';
import { inscreverEventos } from '../loja';

const INTERVALO = 1500;
/** com a aba oculta ninguém está lendo: busca mais devagar para poupar o servidor. */
const INTERVALO_OCULTO = 5000;

/** Mensagem do dono que ainda não foi confirmada pelo servidor (id negativo, só existe na tela). */
export interface Local { id: number; texto: string; estado: 'enviando' | 'erro'; motivo: string | null; criado_em: string }

export interface UsoMensagens {
  conversa: ConversaResumo | null;
  mensagens: Mensagem[];
  locais: Local[];
  carregando: boolean;
  erro: string | null;
  /** falha de rede na busca periódica (a conversa continua na tela). */
  semConexao: boolean;
  abrir(): void;
  enviar(texto: string): void;
  reenviarLocal(id: number): void;
  /** reenvia a última mensagem do dono anterior a uma resposta que falhou. */
  reenviarAntesDe(idResposta: number): void;
}

function juntar(atuais: Mensagem[], novas: Mensagem[]): Mensagem[] {
  if (!novas.length) return atuais;
  const mapa = new Map(atuais.map((m) => [m.id, m]));
  let mudou = false;
  for (const n of novas) {
    const a = mapa.get(n.id);
    // mesma mensagem sem mudança não troca a lista (evita redesenhar e mexer na rolagem à toa)
    if (a && a.texto === n.texto && a.estado === n.estado && (a.anexos?.length ?? 0) === (n.anexos?.length ?? 0)) continue;
    mapa.set(n.id, n); mudou = true;
  }
  return mudou ? [...mapa.values()].sort((x, y) => x.id - y.id) : atuais;
}

export function useMensagens(canal: Canal, alvo: string | null): UsoMensagens {
  const [conversa, setConversa] = useState<ConversaResumo | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [locais, setLocais] = useState<Local[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [semConexao, setSemConexao] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  // espelhos em ref: o laço de busca lê o valor atual sem precisar ser recriado a cada mensagem
  const refMsgs = useRef<Mensagem[]>([]);
  const refId = useRef<number | null>(null);
  const buscando = useRef(false);
  const proximoLocal = useRef(-1);
  const buscarJa = useRef<() => void>(() => {});
  const refLocais = useRef<Local[]>([]);
  refMsgs.current = mensagens;
  refLocais.current = locais;

  useEffect(() => {
    let vivo = true;
    let relogio: ReturnType<typeof setTimeout> | null = null;
    setCarregando(true); setErro(null); setConversa(null); setMensagens([]); refId.current = null;

    const buscar = async () => {
      const id = refId.current;
      if (!vivo || id === null || buscando.current) return;
      buscando.current = true;
      try {
        const lista = refMsgs.current;
        // enquanto há resposta pendente o texto dela cresce com o MESMO id: a busca precisa
        // recomeçar logo antes dela, senão o parcial nunca chegaria
        const pendente = lista.find((m) => m.estado === 'pendente');
        const desde = pendente ? pendente.id - 1 : (lista.length ? lista[lista.length - 1].id : 0);
        const novas = await api.conversas.mensagens(id, desde);
        if (!vivo) return;
        setSemConexao(false);
        if (novas.length) setMensagens((a) => juntar(a, novas));
      } catch {
        if (vivo) setSemConexao(true);
      } finally { buscando.current = false; }
    };
    const agendar = () => {
      if (!vivo) return;
      relogio = setTimeout(async () => { await buscar(); agendar(); }, document.hidden ? INTERVALO_OCULTO : INTERVALO);
    };
    buscarJa.current = () => { void buscar(); };

    void api.conversas.abrir(canal, alvo).then((r) => {
      if (!vivo) return;
      refId.current = r.conversa.id;
      setConversa(r.conversa);
      setMensagens([...r.mensagens].sort((x, y) => x.id - y.id));
      setCarregando(false);
      agendar();
    }).catch((e: unknown) => {
      if (!vivo) return;
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a conversa.');
      setCarregando(false);
    });

    // o pulso da loja avisa antes do próximo ciclo: busca na hora para a resposta aparecer sem atraso
    const sair = inscreverEventos((ev) => {
      if (ev.tipo !== 'conversa.mensagem' && ev.tipo !== 'conversa.digitando' && ev.tipo !== 'reuniao.fala' && ev.tipo !== 'reuniao.encerrada') return;
      const de = ev.dados?.conversa_id;
      if (typeof de === 'number' && refId.current !== null && de !== refId.current) return;
      void buscar();
    });
    const aoVoltar = () => { if (!document.hidden) void buscar(); };
    document.addEventListener('visibilitychange', aoVoltar);

    return () => {
      vivo = false;
      if (relogio) clearTimeout(relogio);
      sair();
      document.removeEventListener('visibilitychange', aoVoltar);
      buscarJa.current = () => {};
    };
  }, [canal, alvo, tentativa]);

  const mandar = useCallback((local: Local) => {
    const id = refId.current;
    if (id === null) return;
    void api.conversas.enviar(id, local.texto).then((r) => {
      setLocais((l) => l.filter((x) => x.id !== local.id));
      setMensagens((a) => juntar(a, r.resposta ? [r.mensagem, r.resposta] : [r.mensagem]));
      buscarJa.current();
    }).catch((e: unknown) => {
      const motivo = e instanceof Error ? e.message : 'Não foi possível enviar.';
      setLocais((l) => l.map((x) => (x.id === local.id ? { ...x, estado: 'erro', motivo } : x)));
    });
  }, []);

  const enviar = useCallback((texto: string) => {
    const limpo = texto.trim();
    if (!limpo || refId.current === null) return;
    // aparece na tela na hora, antes do servidor responder: é o que dá a sensação de fluidez
    const local: Local = { id: proximoLocal.current--, texto: limpo, estado: 'enviando', motivo: null, criado_em: new Date().toISOString() };
    setLocais((l) => [...l, local]);
    mandar(local);
  }, [mandar]);

  const reenviarLocal = useCallback((id: number) => {
    // lê da ref (e não de dentro do setLocais) para o envio acontecer uma vez só
    const alvoLocal = refLocais.current.find((x) => x.id === id);
    if (!alvoLocal || alvoLocal.estado !== 'erro') return;
    const novo: Local = { ...alvoLocal, estado: 'enviando', motivo: null };
    setLocais((l) => l.map((x) => (x.id === id ? novo : x)));
    mandar(novo);
  }, [mandar]);

  const reenviarAntesDe = useCallback((idResposta: number) => {
    const lista = refMsgs.current;
    for (let i = lista.length - 1; i >= 0; i--) {
      const m = lista[i];
      if (m.id < idResposta && (m.autor_tipo === 'dono' || m.autor_tipo === 'pessoa')) { enviar(m.texto); return; }
    }
  }, [enviar]);

  const abrir = useCallback(() => setTentativa((n) => n + 1), []);

  return { conversa, mensagens, locais, carregando, erro, semConexao, abrir, enviar, reenviarLocal, reenviarAntesDe };
}
