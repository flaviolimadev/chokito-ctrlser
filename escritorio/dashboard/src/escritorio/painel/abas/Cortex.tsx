/**
 * Córtex: o cérebro da empresa no topo da aba Setores. Um cérebro (arte gerada) fica no alto
 * e fios descem dele até um nó por setor. Cada evento real do escritório vira um pulso que sai do
 * cérebro e viaja pelo fio até o setor de quem trabalhou, com cor por tipo de neurônio:
 *   memória (memoria.registrada) · agentes (demanda/conversa/arquivo) · subagentes (claude.subagente).
 *
 * Tudo em um canvas só, sem biblioteca, igual ao grafo da memória: a animação só roda enquanto há
 * pulso em voo ou uma batida ambiente, e para de vez quando a aba está oculta, o painel saiu da tela
 * ou o usuário pediu menos movimento. O painel fica aberto o dia todo e não pode gastar bateria à toa.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api';
import type { AgenteResumo, Setor, TipoEvento } from '../../contrato';
import { acoes, inscreverEventos, useAgentes, useEstado, useSetores } from '../../loja';
import './cortex.css';
import { arteUi } from '../../arteEstilo';

const INK = '#201e1d';
const RED = '#ec3013';
const AMBER = '#a85b00';
const DIV = 'rgba(32,30,29,0.22)';

type Neuronio = 'memoria' | 'agente' | 'subagente';
const COR: Record<Neuronio, string> = { memoria: INK, agente: RED, subagente: AMBER };
const ROTULO: Record<Neuronio, string> = { memoria: 'Memória', agente: 'Agentes', subagente: 'Subagentes' };
const ORDEM_LEGENDA: Neuronio[] = ['agente', 'subagente', 'memoria'];

/** No máximo isto de nós: além disso os rótulos viram mancha e o fan de fios fica ilegível. */
const MAX_NOS = 12;
const DUR_VIAGEM = 1150; // ms que o pulso leva do cérebro até o setor
const DUR_FLASH = 520; // ms do anel que estoura no nó quando o pulso chega

/** De qual neurônio é o evento. null = evento que não acende o córtex. */
function classificar(tipo: TipoEvento): Neuronio | null {
  if (tipo === 'memoria.registrada') return 'memoria';
  if (tipo === 'claude.subagente') return 'subagente';
  if (tipo.startsWith('demanda.') || tipo.startsWith('conversa.') || tipo === 'arquivo.salvo') return 'agente';
  return null;
}

interface No { chave: string; nome: string; cor: string; x: number; y: number }
interface Pulso { neuronio: Neuronio; no: number; t0: number }
interface Flash { cor: string; t0: number }

export default function Cortex() {
  const estado = useEstado();
  const setores = useSetores();
  const agentes = useAgentes();

  // os setores que viram nós: setores comuns ativos, por ordem; se só houver salas, cai pra elas.
  const nosFonte = useMemo(() => {
    const ativos = setores.filter((s) => s.ativo);
    const comuns = ativos.filter((s) => s.tipo !== 'sala').sort((a, b) => a.ordem - b.ordem);
    const base = comuns.length ? comuns : ativos.sort((a, b) => a.ordem - b.ordem);
    return base.slice(0, MAX_NOS);
  }, [setores]);

  // tallies da sessão (sobem a cada evento) e a última frase do que aconteceu
  const [contagem, setContagem] = useState<Record<Neuronio, number>>({ memoria: 0, agente: 0, subagente: 0 });
  const [agora, setAgora] = useState<string | null>(null);

  // Memória é estoque, não fluxo: o número mostrado é o total real já guardado (mesma fonte da aba
  // Memória) + as memórias novas da sessão. Agentes e subagentes seguem sendo atividade da sessão.
  // Sem isto o "Memória" ficava 0 pra sempre, porque memória nova é rara e o contador nascia zerado.
  const [memBase, setMemBase] = useState<number | null>(null);
  useEffect(() => {
    let vivo = true;
    const carregar = () => api.memorias.grafo()
      .then((g) => { if (vivo) setMemBase(g.nos.reduce((n, no) => n + (no.tipo === 'memoria' ? 1 : 0), 0)); })
      .catch(() => { /* mantém o que tinha; o delta da sessão ainda soma */ });
    carregar();
    return () => { vivo = false; };
  }, []);

  // dados vivos espelhados em refs para o laço do canvas ler sem reiniciar
  const agentesRef = useRef<AgenteResumo[]>(agentes);
  const nosRef = useRef<Setor[]>(nosFonte);
  useEffect(() => { agentesRef.current = agentes; }, [agentes]);
  useEffect(() => { nosRef.current = nosFonte; }, [nosFonte]);

  const palco = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const [sobre, setSobre] = useState(false);

  const motorOn = !!estado?.motor.online;
  const trabalhando = useMemo(() => agentes.filter((a) => a.estado === 'trabalhando').length, [agentes]);

  // assinatura estável dos nós: o canvas só se reconstrói quando o conjunto de setores muda de verdade
  const sig = nosFonte.map((s) => s.chave).join('|');

  useEffect(() => {
    const caixa = palco.current; const canvas = tela.current;
    if (!caixa || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduz = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;

    let largura = 0; let altura = 0; let dpr = 1;
    let nos: No[] = [];
    let cerebro = { cx: 0, cy: 0, r: 0, baseX: 0, baseY: 0 };
    const pulsos: Pulso[] = [];
    const flashes: Map<number, Flash> = new Map();
    let brilho = 0; let brilhoCor = RED; // flare do cérebro quando um sinal sai
    let sobreNo = -1;
    let quadroId = 0; let vivo = true; let naTela = true;

    // a arte do cérebro (desenho no canvas; onload/src ligados só lá embaixo, quando acordar já existe)
    const img = new Image();
    let imgOk = false;

    const medir = () => {
      const r = caixa.getBoundingClientRect();
      largura = Math.max(1, r.width); altura = Math.max(1, r.height);
      dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      canvas.width = Math.round(largura * dpr); canvas.height = Math.round(altura * dpr);
      // cérebro centralizado no alto; a base dele é a origem de todos os fios
      const r0 = Math.min(largura * 0.28, altura * 0.40, 150);
      cerebro = { cx: largura / 2, cy: 10 + r0, r: r0, baseX: largura / 2, baseY: 10 + r0 + r0 * 0.55 };
      // nós espalhados numa fileira em arco raso embaixo, com faixa livre abaixo do cérebro
      const n = nosRef.current.length;
      const margem = Math.min(56, largura * 0.12);
      const baixo = altura - 40;
      nos = nosRef.current.map((s, i) => {
        const fx = n <= 1 ? 0.5 : i / (n - 1);
        const x = margem + fx * (largura - margem * 2);
        // leve arco: pontas sobem um pouco em relação ao centro
        const arco = Math.abs(fx - 0.5) * 2; // 0 no centro, 1 nas pontas
        const y = baixo - arco * Math.min(22, altura * 0.07);
        return { chave: s.chave, nome: s.nome, cor: s.cor || INK, x, y };
      });
    };

    const pontoFio = (no: No, t: number) => {
      // bezier quadrática do cérebro ao nó, com leve barriga pra fora pra virar leque de dendritos
      const p0x = cerebro.baseX; const p0y = cerebro.baseY;
      const p2x = no.x; const p2y = no.y;
      const cx = (p0x + p2x) / 2 + (p2x - p0x) * 0.12;
      const cy = p0y + (p2y - p0y) * 0.42;
      const u = 1 - t;
      return {
        x: u * u * p0x + 2 * u * t * cx + t * t * p2x,
        y: u * u * p0y + 2 * u * t * cy + t * t * p2y,
      };
    };
    const traçarFio = (no: No) => {
      const p0x = cerebro.baseX; const p0y = cerebro.baseY;
      const cx = (p0x + no.x) / 2 + (no.x - p0x) * 0.12;
      const cy = p0y + (no.y - p0y) * 0.42;
      ctx.beginPath(); ctx.moveTo(p0x, p0y); ctx.quadraticCurveTo(cx, cy, no.x, no.y);
    };

    const desenhar = (agr: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largura, altura);

      // cérebro ao fundo, com batida ambiente + flare de evento somados em 'lighter' pra parecer que acende
      if (imgOk) {
        const bs = cerebro.r * 2;
        const suave = ctx.imageSmoothingEnabled;
        if (img.src.includes('/arte-pixel/')) ctx.imageSmoothingEnabled = false; // pixel art amplia sem borrar
        ctx.drawImage(img, cerebro.cx - bs / 2, cerebro.cy - bs / 2, bs, bs);
        ctx.imageSmoothingEnabled = suave;
      } else {
        ctx.fillStyle = 'rgba(32,30,29,0.08)';
        ctx.beginPath(); ctx.arc(cerebro.cx, cerebro.cy, cerebro.r * 0.8, 0, Math.PI * 2); ctx.fill();
      }
      {
        const base = reduz ? 0 : 0.05 + 0.03 * (0.5 + 0.5 * Math.sin(agr / 1600));
        const g = Math.max(base, brilho);
        if (g > 0.001) {
          ctx.globalCompositeOperation = 'lighter';
          const rg = ctx.createRadialGradient(cerebro.cx, cerebro.cy, 0, cerebro.cx, cerebro.cy, cerebro.r * 1.15);
          const cor = brilho > base ? brilhoCor : RED;
          rg.addColorStop(0, corAlfa(cor, Math.min(0.85, g)));
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.arc(cerebro.cx, cerebro.cy, cerebro.r * 1.15, 0, Math.PI * 2); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
      }

      // 1) fios em repouso
      ctx.lineWidth = 1.2; ctx.strokeStyle = DIV; ctx.lineCap = 'round';
      for (const no of nos) { traçarFio(no); ctx.stroke(); }

      // 2) pulsos em viagem (acendem o fio por onde passam)
      for (const p of pulsos) {
        const t = Math.min(1, (agr - p.t0) / DUR_VIAGEM);
        const no = nos[p.no]; if (!no) continue;
        const cor = COR[p.neuronio];
        // rastro curto brilhando atrás da cabeça
        ctx.lineWidth = 2.4; ctx.strokeStyle = cor;
        const t0 = Math.max(0, t - 0.14);
        ctx.beginPath();
        for (let k = 0; k <= 8; k++) {
          const tt = t0 + ((t - t0) * k) / 8;
          const pt = pontoFio(no, tt);
          ctx.globalAlpha = (k / 8) * 0.9;
          if (k === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke(); ctx.globalAlpha = 1;
        // cabeça
        const h = pontoFio(no, t);
        const brilhoH = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 9);
        brilhoH.addColorStop(0, cor); brilhoH.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = brilhoH; ctx.beginPath(); ctx.arc(h.x, h.y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(h.x, h.y, 3, 0, Math.PI * 2); ctx.fill();
      }

      // 3) nós (um por setor): bolinha na cor do setor. O nome aparece ao passar o mouse e dá um
      // flash quando um sinal chega, pra você ver na hora qual setor acendeu. (21 nomes fixos virariam mancha.)
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.font = '700 11px Archivo, system-ui, sans-serif';
      for (let i = 0; i < nos.length; i++) {
        const no = nos[i];
        const fl = flashes.get(i);
        const ft = fl ? (agr - fl.t0) / DUR_FLASH : 1;
        if (fl && ft >= 1) flashes.delete(i);
        const acendeu = !!fl && ft < 1;
        const ativo = i === sobreNo;
        const rr = ativo || acendeu ? 7 : 5;
        ctx.fillStyle = no.cor;
        ctx.beginPath(); ctx.arc(no.x, no.y, rr, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = ativo || acendeu ? 2.4 : 1.4; ctx.strokeStyle = INK;
        ctx.beginPath(); ctx.arc(no.x, no.y, rr, 0, Math.PI * 2); ctx.stroke();
        // anel que estoura quando o sinal chega
        if (fl && ft < 1) { ctx.globalAlpha = 1 - ft; ctx.lineWidth = 2.2; ctx.strokeStyle = fl.cor; ctx.beginPath(); ctx.arc(no.x, no.y, 6 + ft * 16, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
        // nome: etiqueta escura fixa ao passar o mouse; ou texto que some junto do flash quando acende
        if (ativo || acendeu) {
          const nome = no.nome.length > 24 ? no.nome.slice(0, 23) + '…' : no.nome;
          const ly = no.y + 11;
          if (ativo) {
            const w = ctx.measureText(nome).width + 10;
            ctx.fillStyle = INK; ctx.fillRect(no.x - w / 2, ly, w, 17);
            ctx.fillStyle = '#f3f2f2'; ctx.fillText(nome, no.x, ly + 3);
          } else {
            ctx.globalAlpha = Math.max(0, 1 - ft); ctx.fillStyle = INK; ctx.fillText(nome, no.x, ly); ctx.globalAlpha = 1;
          }
        }
      }

    };

    const precisaAnimar = () => pulsos.length > 0 || flashes.size > 0 || brilho > 0.01 || (!reduz && naTela);

    const laco = () => {
      quadroId = 0;
      if (!vivo) return;
      const agr = now();
      // tira os pulsos que já chegaram e dispara o flash no nó
      for (let i = pulsos.length - 1; i >= 0; i--) {
        if (agr - pulsos[i].t0 >= DUR_VIAGEM) {
          const p = pulsos[i];
          if (nos[p.no]) flashes.set(p.no, { cor: COR[p.neuronio], t0: agr });
          pulsos.splice(i, 1);
        }
      }
      brilho *= 0.94;
      desenhar(agr);
      if (precisaAnimar() && !document.hidden && naTela) quadroId = requestAnimationFrame(laco);
      else quadroId = 0;
    };
    const acordar = () => { if (!quadroId && vivo && !document.hidden && naTela) quadroId = requestAnimationFrame(laco); };

    const disparar = (neuronio: Neuronio, noIndex: number) => {
      brilho = Math.max(brilho, 0.55); brilhoCor = COR[neuronio];
      if (noIndex >= 0 && noIndex < nos.length) {
        pulsos.push({ neuronio, no: noIndex, t0: now() });
        if (pulsos.length > 48) pulsos.shift();
      }
      if (reduz) { desenhar(now()); if (noIndex >= 0) flashes.set(noIndex, { cor: COR[neuronio], t0: now() }); desenhar(now()); }
      else acordar();
    };

    // resolve o nó (índice) de um evento pelo setor dele ou pelo setor do agente
    const acharNo = (setorChave: string | null, agenteChave: string | null): number => {
      let chave = setorChave;
      if (!chave && agenteChave) chave = agentesRef.current.find((a) => a.chave === agenteChave)?.setor_chave ?? null;
      if (!chave) return -1;
      return nos.findIndex((no) => no.chave === chave);
    };

    const paraLocal = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    };
    const noEm = (x: number, y: number): number => {
      for (let i = 0; i < nos.length; i++) if (Math.hypot(nos[i].x - x, nos[i].y - y) <= 14) return i;
      return -1;
    };
    const mover = (ev: PointerEvent) => {
      const p = paraLocal(ev); const i = noEm(p.x, p.y);
      if (i !== sobreNo) { sobreNo = i; setSobre(i >= 0); if (!quadroId) desenhar(now()); }
    };
    const clicar = (ev: PointerEvent) => {
      const p = paraLocal(ev); const i = noEm(p.x, p.y);
      if (i >= 0 && nos[i]) { acoes.selecionar({ tipo: 'setor', chave: nos[i].chave }); acoes.focarSetor(nos[i].chave); }
    };
    const sair = () => { if (sobreNo !== -1) { sobreNo = -1; setSobre(false); if (!quadroId) desenhar(now()); } };

    img.onload = () => { imgOk = true; acordar(); };
    img.src = arteUi('/arte/ui/cortex-cerebro.webp');

    medir();
    desenhar(now());
    acordar();

    const obs = new ResizeObserver(() => { medir(); if (!quadroId) desenhar(now()); acordar(); });
    obs.observe(caixa);
    const io = new IntersectionObserver((e) => {
      naTela = e[0]?.isIntersecting ?? true;
      if (naTela) acordar();
    }, { threshold: 0.05 });
    io.observe(caixa);
    const aoVisibilidade = () => { if (!document.hidden) acordar(); };
    document.addEventListener('visibilitychange', aoVisibilidade);

    canvas.addEventListener('pointermove', mover);
    canvas.addEventListener('pointerleave', sair);
    canvas.addEventListener('pointerup', clicar);

    // a fonte da verdade do tempo real: cada evento do pulso passa por aqui
    const desinscrever = inscreverEventos((ev) => {
      const neuronio = classificar(ev.tipo);
      if (!neuronio) return;
      const i = acharNo(ev.setor_chave, ev.agente_chave);
      disparar(neuronio, i);
      setContagem((c) => ({ ...c, [neuronio]: c[neuronio] + 1 }));
      if (ev.texto) setAgora(ev.texto);
    });

    return () => {
      vivo = false; if (quadroId) cancelAnimationFrame(quadroId);
      obs.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', aoVisibilidade);
      canvas.removeEventListener('pointermove', mover);
      canvas.removeEventListener('pointerleave', sair);
      canvas.removeEventListener('pointerup', clicar);
      desinscrever();
    };
  }, [sig]);

  if (!estado || !nosFonte.length) return null;

  return (
    <section className="evcx" aria-label="Córtex do escritório em tempo real">
      <div className="evcx-topo">
        <div className="evcx-titulo">
          <h3>Córtex</h3>
          <span className="evcx-sub">Memória, agentes e subagentes trabalhando agora, como neurônios.</span>
        </div>
        <span className={`evcx-motor${motorOn ? ' on' : ''}`} title={motorOn ? 'Motor ligado' : 'Motor desligado'}>
          <span className="bolinha" />{motorOn ? 'ao vivo' : 'parado'}
        </span>
      </div>

      <div className="evcx-palco" ref={palco}>
        <canvas ref={tela} className={sobre ? 'sobre' : undefined}
          role="img" aria-label={`Cérebro ligado por fios a ${nosFonte.length} setores. Os fios pulsam quando a memória, os agentes e os subagentes trabalham.`} />
      </div>

      <div className="evcx-rodape">
        {ORDEM_LEGENDA.map((n) => {
          // Memória mostra o estoque real (base da API + novas da sessão); as outras, a atividade da sessão.
          const valor = n === 'memoria' ? (memBase ?? 0) + contagem.memoria : contagem[n];
          return (
            <span className="evcx-legenda" key={n}>
              <span className="ponto" style={{ background: COR[n] }} />
              {ROTULO[n]}<span className="n">{valor}</span>
            </span>
          );
        })}
        <span className="evcx-agora">{agora ? agora : `${trabalhando === 1 ? '1 agente' : `${trabalhando} agentes`} trabalhando agora`}</span>
      </div>
    </section>
  );
}

/** now() em ms, estável fora do SSR. */
function now(): number { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

/** cor hex #rrggbb com alfa, para o gradiente do flare. */
function corAlfa(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
