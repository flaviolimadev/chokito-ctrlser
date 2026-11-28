/**
 * Grafo da mega memória em canvas, sem biblioteca.
 * A simulação de forças (repulsão entre nós, mola nos elos, puxão para o centro) esfria sozinha
 * e o laço de animação para quando tudo assenta: o painel fica aberto o dia todo e não pode
 * gastar bateria desenhando um grafo parado.
 */
import { useEffect, useRef, useState } from 'react';
import type { GrafoMemoria } from '../../contrato';
import { IconeMais } from '../../ui/icones';
import { Botao, cx } from '../../ui/kit';

export type NoGrafo = GrafoMemoria['nos'][number];
/** Acima disso o desenho vira uma mancha e a repulsão (n ao quadrado) pesa no celular. */
export const LIMITE_NOS = 400;

const COR_TEXTO = '#201e1d';
const COR_ACENTO = '#ec3013';
const COR_MEMORIA = '#8a8686';
const ORDEM: Record<NoGrafo['tipo'], number> = { empresa: 0, setor: 1, agente: 2, memoria: 3 };

interface Ponto extends NoGrafo { x: number; y: number; vx: number; vy: number; r: number; preso: boolean }
interface Camera { x: number; y: number; z: number }

/** Corta no limite visual mantendo a estrutura (empresa, setores, agentes) e descartando memórias excedentes. */
export function limitar(g: GrafoMemoria): { grafo: GrafoMemoria; cortados: number } {
  if (g.nos.length <= LIMITE_NOS) return { grafo: g, cortados: 0 };
  const nos = [...g.nos].sort((a, b) => ORDEM[a.tipo] - ORDEM[b.tipo] || b.peso - a.peso).slice(0, LIMITE_NOS);
  const ids = new Set(nos.map((n) => n.id));
  return { grafo: { nos, elos: g.elos.filter((e) => ids.has(e.de) && ids.has(e.para)) }, cortados: g.nos.length - nos.length };
}

function raio(n: NoGrafo): number {
  const base = n.tipo === 'memoria' ? 3 : n.tipo === 'agente' ? 5 : n.tipo === 'setor' ? 8 : 12;
  return Math.min(26, base + Math.sqrt(Math.max(0, n.peso)) * 1.6);
}
function corDo(n: NoGrafo): string {
  if (n.tipo === 'empresa') return COR_ACENTO;
  if (n.tipo === 'memoria') return COR_MEMORIA;
  return n.cor || COR_TEXTO;
}

export function Grafo({ grafo, aoClicar }: { grafo: GrafoMemoria; aoClicar: (no: NoGrafo) => void }) {
  const quadro = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const clique = useRef(aoClicar);
  clique.current = aoClicar;
  const comando = useRef<(fator: number | 'encaixar') => void>(() => {});
  const [cursor, setCursor] = useState<'solto' | 'sobre' | 'arrastando'>('solto');

  useEffect(() => {
    const caixa = quadro.current; const canvas = tela.current;
    if (!caixa || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // posição inicial em espiral: determinística, então o mesmo grafo abre sempre parecido
    const pontos: Ponto[] = grafo.nos.map((n, i) => {
      const a = i * 2.399963; const d = 18 * Math.sqrt(i);
      return { ...n, x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, r: raio(n), preso: false };
    });
    const indice = new Map(pontos.map((p, i) => [p.id, i]));
    const elos = grafo.elos.map((e) => [indice.get(e.de), indice.get(e.para)] as const)
      .filter((e): e is readonly [number, number] => e[0] !== undefined && e[1] !== undefined);

    const cam: Camera = { x: 0, y: 0, z: 1 };
    let largura = 0; let altura = 0; let dpr = 1;
    let calor = 1; let quadroId = 0; let vivo = true;
    let sobre: Ponto | null = null;

    const medir = () => {
      const r = caixa.getBoundingClientRect();
      largura = Math.max(1, r.width); altura = Math.max(1, r.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(largura * dpr); canvas.height = Math.round(altura * dpr);
    };

    const passo = () => {
      const n = pontos.length;
      for (let i = 0; i < n; i++) {
        const a = pontos[i];
        for (let j = i + 1; j < n; j++) {
          const b = pontos[j];
          let dx = a.x - b.x; let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy;
          // dois nós no mesmo ponto não têm direção: empurra um pouco para destravar
          if (d2 < 0.01) { dx = (i % 2 ? 1 : -1) * 0.5; dy = 0.5; d2 = 0.5; }
          if (d2 > 90000) continue;
          const f = (900 * calor) / d2; const d = Math.sqrt(d2);
          const fx = (dx / d) * f; const fy = (dy / d) * f;
          a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
        }
      }
      for (const [i, j] of elos) {
        const a = pontos[i]; const b = pontos[j];
        const dx = b.x - a.x; const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - (36 + a.r + b.r)) * 0.03 * calor;
        const fx = (dx / d) * f; const fy = (dy / d) * f;
        a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
      }
      for (const p of pontos) {
        if (p.preso) { p.vx = 0; p.vy = 0; continue; }
        p.vx = (p.vx - p.x * 0.004 * calor) * 0.82; p.vy = (p.vy - p.y * 0.004 * calor) * 0.82;
        p.x += Math.max(-24, Math.min(24, p.vx)); p.y += Math.max(-24, Math.min(24, p.vy));
      }
      calor *= 0.985;
    };

    const desenhar = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largura, altura);
      ctx.translate(largura / 2 + cam.x, altura / 2 + cam.y);
      ctx.scale(cam.z, cam.z);
      ctx.lineWidth = 1 / cam.z;
      ctx.strokeStyle = 'rgba(32,30,29,0.22)';
      ctx.beginPath();
      for (const [i, j] of elos) { ctx.moveTo(pontos[i].x, pontos[i].y); ctx.lineTo(pontos[j].x, pontos[j].y); }
      ctx.stroke();
      for (const p of pontos) {
        ctx.fillStyle = corDo(p);
        // forma distingue o tipo mesmo para quem não vê cor: quadrado é estrutura, círculo é gente e memória
        if (p.tipo === 'setor' || p.tipo === 'empresa') ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
        if (p.tipo === 'agente' || p === sobre) {
          ctx.lineWidth = (p === sobre ? 3 : 1.5) / cam.z; ctx.strokeStyle = COR_TEXTO;
          if (p.tipo === 'setor' || p.tipo === 'empresa') ctx.strokeRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
          else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke(); }
        }
      }
      // rótulos em tamanho de tela fixo: de longe só a estrutura, de perto também os agentes
      const fonte = 11 / cam.z;
      ctx.font = `600 ${fonte}px Archivo, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const p of pontos) {
        const mostra = p === sobre || p.tipo === 'empresa' || p.tipo === 'setor' || (p.tipo === 'agente' && cam.z > 1.1);
        if (!mostra) continue;
        const texto = p.rotulo.length > 40 ? `${p.rotulo.slice(0, 39)}…` : p.rotulo;
        if (p === sobre) {
          const w = ctx.measureText(texto).width + 8 / cam.z;
          ctx.fillStyle = COR_TEXTO; ctx.fillRect(p.x - w / 2, p.y + p.r + 3 / cam.z, w, fonte + 6 / cam.z);
          ctx.fillStyle = '#f3f2f2';
        } else ctx.fillStyle = COR_TEXTO;
        ctx.fillText(texto, p.x, p.y + p.r + 6 / cam.z);
      }
    };

    const laco = () => {
      quadroId = 0;
      if (!vivo) return;
      if (calor > 0.02) passo();
      desenhar();
      if (calor > 0.02 && !document.hidden) quadroId = requestAnimationFrame(laco);
    };
    const acordar = (novoCalor?: number) => {
      if (novoCalor !== undefined) calor = Math.max(calor, novoCalor);
      if (!quadroId && vivo) quadroId = requestAnimationFrame(laco);
    };

    const paraMundo = (cx0: number, cy0: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx0 - r.left - largura / 2 - cam.x) / cam.z, y: (cy0 - r.top - altura / 2 - cam.y) / cam.z };
    };
    const acharNo = (cx0: number, cy0: number): Ponto | null => {
      const m = paraMundo(cx0, cy0);
      // folga mínima de toque em pixels de tela: memória tem 3px de raio e seria impossível acertar com o dedo
      const folga = 9 / cam.z;
      let melhor: Ponto | null = null; let dist = Infinity;
      for (const p of pontos) {
        const d = Math.hypot(p.x - m.x, p.y - m.y);
        if (d <= Math.max(p.r, folga) && d < dist) { melhor = p; dist = d; }
      }
      return melhor;
    };
    const zoom = (fator: number, cx0?: number, cy0?: number) => {
      const r = canvas.getBoundingClientRect();
      const px = (cx0 ?? r.left + largura / 2) - r.left - largura / 2;
      const py = (cy0 ?? r.top + altura / 2) - r.top - altura / 2;
      const novo = Math.max(0.2, Math.min(4, cam.z * fator));
      // mantém sob o cursor o mesmo ponto do mundo
      cam.x = px - ((px - cam.x) / cam.z) * novo; cam.y = py - ((py - cam.y) / cam.z) * novo; cam.z = novo;
      acordar();
    };
    const encaixar = () => {
      if (!pontos.length) return;
      let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
      for (const p of pontos) { x0 = Math.min(x0, p.x - p.r); x1 = Math.max(x1, p.x + p.r); y0 = Math.min(y0, p.y - p.r); y1 = Math.max(y1, p.y + p.r); }
      cam.z = Math.max(0.2, Math.min(2, Math.min(largura / (x1 - x0 + 60), altura / (y1 - y0 + 60))));
      cam.x = -((x0 + x1) / 2) * cam.z; cam.y = -((y0 + y1) / 2) * cam.z;
      acordar();
    };
    comando.current = (f) => { if (f === 'encaixar') encaixar(); else zoom(f); };

    const dedos = new Map<number, { x: number; y: number }>();
    let pego: Ponto | null = null; let moveu = 0; let pinca = 0;
    const baixar = (ev: PointerEvent) => {
      canvas.setPointerCapture(ev.pointerId);
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      moveu = 0;
      if (dedos.size === 1) { pego = acharNo(ev.clientX, ev.clientY); if (pego) pego.preso = true; setCursor('arrastando'); }
      else { if (pego) pego.preso = false; pego = null; const [a, b] = [...dedos.values()]; pinca = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const mover = (ev: PointerEvent) => {
      const antes = dedos.get(ev.pointerId);
      if (!antes) {
        const achado = acharNo(ev.clientX, ev.clientY);
        if (achado !== sobre) { sobre = achado; setCursor(achado ? 'sobre' : 'solto'); acordar(); }
        return;
      }
      const dx = ev.clientX - antes.x; const dy = ev.clientY - antes.y;
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      moveu += Math.abs(dx) + Math.abs(dy);
      if (dedos.size >= 2) {
        const [a, b] = [...dedos.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinca > 0 && d > 0) zoom(d / pinca, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinca = d;
      } else if (pego) { pego.x += dx / cam.z; pego.y += dy / cam.z; sobre = pego; acordar(0.35); }
      else { cam.x += dx; cam.y += dy; acordar(); }
    };
    const soltar = (ev: PointerEvent) => {
      if (!dedos.delete(ev.pointerId)) return;
      const alvo = pego;
      if (pego) { pego.preso = false; pego = null; }
      pinca = 0;
      setCursor(sobre ? 'sobre' : 'solto');
      // só conta como clique se o dedo praticamente não andou (senão foi arrasto)
      if (ev.type === 'pointerup' && alvo && moveu < 6) clique.current(alvo);
    };
    const sair = () => { if (sobre && !dedos.size) { sobre = null; setCursor('solto'); acordar(); } };
    const roda = (ev: WheelEvent) => { ev.preventDefault(); zoom(Math.exp(-ev.deltaY * 0.0015), ev.clientX, ev.clientY); };
    const visivel = () => { if (!document.hidden) acordar(); };

    medir();
    // adianta a simulação antes do primeiro quadro para o grafo não abrir como uma explosão
    for (let i = 0; i < 120; i++) passo();
    encaixar();
    const obs = new ResizeObserver(() => { medir(); acordar(); });
    obs.observe(caixa);
    canvas.addEventListener('pointerdown', baixar); canvas.addEventListener('pointermove', mover);
    canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
    canvas.addEventListener('pointerleave', sair);
    canvas.addEventListener('wheel', roda, { passive: false });
    document.addEventListener('visibilitychange', visivel);
    return () => {
      vivo = false; obs.disconnect();
      if (quadroId) cancelAnimationFrame(quadroId);
      canvas.removeEventListener('pointerdown', baixar); canvas.removeEventListener('pointermove', mover);
      canvas.removeEventListener('pointerup', soltar); canvas.removeEventListener('pointercancel', soltar);
      canvas.removeEventListener('pointerleave', sair);
      canvas.removeEventListener('wheel', roda);
      document.removeEventListener('visibilitychange', visivel);
    };
  }, [grafo]);

  return (
    <div className="evm-grafo" ref={quadro}>
      <canvas ref={tela} className={cx(cursor === 'arrastando' && 'arrastando', cursor === 'sobre' && 'sobre')}
        role="img" aria-label={`Grafo da memória com ${grafo.nos.length} pontos e ${grafo.elos.length} ligações`} />
      <div className="evm-grafo-zoom">
        <Botao pequeno icone={<IconeMais tamanho={14} />} aria-label="Aproximar" onClick={() => comando.current(1.3)} />
        <Botao pequeno aria-label="Afastar" onClick={() => comando.current(1 / 1.3)}>−</Botao>
        <Botao pequeno onClick={() => comando.current('encaixar')}>Encaixar</Botao>
      </div>
      <span className="evm-grafo-dica">Arraste para mover, use a roda ou a pinça para o zoom. Toque num agente para abrir a ficha, numa memória para ler.</span>
    </div>
  );
}
