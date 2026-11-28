/**
 * Cena · o componente. Um canvas 2D que encena o estado real do escritório.
 *
 * NÃO importa a loja (contrato 6.2): recebe estado, arte, seleção e as duas inscrições por props.
 * Assim a cena roda igual na bancada de teste e no escritório de verdade, e pode ser trocada sem
 * mexer em mais nada.
 *
 * O laço de desenho vive fora do React (refs + requestAnimationFrame). As props novas só trocam o
 * conteúdo dos refs: nenhum quadro de animação passa por render do React.
 */
import { useEffect, useRef } from 'react';
import type { EstadoEscritorio, Evento, ManifestoArte } from '../contrato';
import { arrastar, avancarCamera, criarCamera, enquadrar, seguir, zoomNoPonto } from './camera';
import { alturaDoCerebroNaTela, criarCortexCena, desenharCerebroCortex, desenharFiosCortex, prepararCortex, registrarEventoCortex, type LayoutCortex } from './cortexCena';
import { acertar, desenharQuadro, type Pintado } from './desenho';
import { aplicarEvento } from './eventos';
import { arteDoLote, atualizarMundo, caixaDoLote, criarMundo, type Lote } from './mundo';
import { avancar, criarSimulacao, sincronizar } from './simulacao';

export type SelecaoCena = { tipo: 'setor' | 'agente'; chave: string } | null;
export type ComandoCena = { tipo: 'focar-setor' | 'seguir-agente' | 'encaixar'; chave?: string };

export interface CenaProps {
  estado: EstadoEscritorio;
  arte: ManifestoArte;
  selecao: SelecaoCena;
  aoSelecionar(s: SelecaoCena): void;
  inscreverEventos(fn: (e: Evento) => void): () => void;
  inscreverComandos(fn: (c: ComandoCena) => void): () => void;
  aoZoom?(z: number): void;
}

export default function Cena(props: CenaProps) {
  const caixaRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // as props mais recentes ficam num ref para o laço ler sem recriar o efeito
  const p = useRef(props);
  p.current = props;

  useEffect(() => {
    const caixa = caixaRef.current; const canvas = canvasRef.current;
    if (!caixa || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mundo = criarMundo(); const sim = criarSimulacao(); const cam = criarCamera();
    const cortex = criarCortexCena();
    let vw = 0, vh = 0, dpr = 1;
    let pintado: Pintado | null = null;
    let estadoVisto: EstadoEscritorio | null = null;
    let enquadrou = false;
    let agora = 0;            // relógio da cena em ms: só anda com a aba visível
    let ultimo = 0; let quadro = 0; let zoomAvisado = 0;

    const arteDe = (l: Lote) => arteDoLote(l, p.current.arte, p.current.estado.convivencia?.tema ?? 'sem-tema');
    const margem = () => (vw < 640 ? 14 : 48);
    // o cérebro flutua acima do telhado: a caixa do encaixe sobe o tanto que ele ocupa na tela
    // (duas passadas, porque o tamanho dele depende do zoom que a própria caixa define)
    const encaixar = (imediato: boolean) => {
      const base = mundo.caixa;
      const zoomDe = (y0: number) => Math.min((vw - margem() * 2) / Math.max(1, base.x1 - base.x0), (vh - margem() * 2) / Math.max(1, base.y1 - y0));
      let y0 = base.y0;
      for (let i = 0; i < 2; i++) { const z = Math.max(0.05, zoomDe(y0)); y0 = base.y0 - alturaDoCerebroNaTela(z, vw) / z; }
      enquadrar(cam, { ...base, y0 }, vw, vh, margem(), imediato, 1.2);
    };
    const focarSetor = (chave: string) => {
      const l = mundo.lotes.get(chave);
      if (!l) return;
      const c = caixaDoLote(l, arteDe(l));
      enquadrar(cam, { x0: c.x, y0: c.y - 40, x1: c.x + c.w, y1: c.y + c.h + 20 }, vw, vh, vw < 640 ? 18 : 90, false, 1.6);
    };

    const medir = () => {
      const r = caixa.getBoundingClientRect();
      // DPR limitado a 2: acima disso o custo quadruplica e o olho não vê diferença na cena
      dpr = Math.min(2, window.devicePixelRatio || 1);
      vw = Math.max(1, Math.round(r.width)); vh = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    };
    medir();
    // só mede de novo: reenquadrar aqui faria a câmera pular quando a barra do navegador do celular some
    const obs = new ResizeObserver(medir);
    obs.observe(caixa);

    const passo = (ts: number) => {
      quadro = requestAnimationFrame(passo);
      const dt = Math.min(0.1, ultimo ? (ts - ultimo) / 1000 : 0.016);
      ultimo = ts; agora += dt * 1000;
      const estado = p.current.estado;
      if (estado !== estadoVisto) {
        estadoVisto = estado;
        atualizarMundo(mundo, estado.setores, agora);
        sincronizar(sim, mundo, estado, arteDe, agora);
      }
      if (!enquadrou && mundo.ordem.length && vw > 1) { encaixar(true); enquadrou = true; }
      avancar(sim, mundo, estado, arteDe, dt, agora);
      if (cam.seguindo) {
        const b = sim.bonecos.get(cam.seguindo);
        if (b && cam.alvo) { cam.alvo.x = b.x; cam.alvo.y = b.y - 40; } else if (!b) cam.seguindo = null;
      }
      avancarCamera(cam, dt);
      // córtex em duas camadas: os fios entram no quadro antes das placas (não riscam rótulo) e o
      // cérebro vem por cima de tudo, ancorado nas salas que o quadro acabou de projetar
      const camada: { lay: LayoutCortex | null } = { lay: null };
      pintado = desenharQuadro({
        ctx, vw, vh, dpr, cam, mundo, sim, estado, arte: p.current.arte, arteDe, selecao: p.current.selecao, agora, relogio: new Date(),
        antesDasPlacas: (lotes) => {
          camada.lay = prepararCortex(cortex, lotes, cam, vw, dpr, agora);
          if (camada.lay) desenharFiosCortex(ctx, camada.lay);
        },
      });
      if (camada.lay) desenharCerebroCortex(ctx, camada.lay);
      if (Math.abs(cam.zoom - zoomAvisado) > 0.004) { zoomAvisado = cam.zoom; p.current.aoZoom?.(cam.zoom); }
    };
    const ligar = () => { if (!quadro) { ultimo = 0; quadro = requestAnimationFrame(passo); } };
    const desligar = () => { if (quadro) { cancelAnimationFrame(quadro); quadro = 0; } };
    // aba oculta: nada de simular nem desenhar (bateria do celular e do notebook)
    const visibilidade = () => (document.hidden ? desligar() : ligar());
    document.addEventListener('visibilitychange', visibilidade);
    ligar();

    const sairEventos = p.current.inscreverEventos((e) => {
      aplicarEvento(sim, mundo, p.current.estado, e, agora);
      registrarEventoCortex(cortex, mundo, p.current.estado, e, agora);
    });
    const sairComandos = p.current.inscreverComandos((c) => {
      if (c.tipo === 'encaixar') encaixar(false);
      else if (c.tipo === 'focar-setor' && c.chave) focarSetor(c.chave);
      else if (c.tipo === 'seguir-agente' && c.chave && sim.bonecos.has(c.chave)) seguir(cam, c.chave);
    });

    // gestos: um dedo ou o mouse arrasta, dois dedos fazem pinça, toque curto e parado é clique
    const dedos = new Map<number, { x: number; y: number }>();
    let inicio: { x: number; y: number; t: number } | null = null;
    let andou = 0; let distPinca = 0;
    const local = (e: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const aoDescer = (e: PointerEvent) => {
      const q = local(e);
      dedos.set(e.pointerId, q);
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético não tem captura */ }
      if (dedos.size === 1) { inicio = { ...q, t: performance.now() }; andou = 0; canvas.style.cursor = 'grabbing'; }
      else { inicio = null; const [a, b] = [...dedos.values()]; distPinca = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const aoMover = (e: PointerEvent) => {
      const q = local(e);
      const antes = dedos.get(e.pointerId);
      if (!antes) {
        if (e.pointerType === 'mouse' && pintado) canvas.style.cursor = acertar(pintado, q.x, q.y) ? 'pointer' : 'grab';
        return;
      }
      dedos.set(e.pointerId, q);
      if (dedos.size === 1) {
        andou += Math.abs(q.x - antes.x) + Math.abs(q.y - antes.y);
        if (andou > 5) arrastar(cam, q.x - antes.x, q.y - antes.y);
      } else if (dedos.size === 2) {
        const [a, b] = [...dedos.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (distPinca > 0 && d > 0) zoomNoPonto(cam, vw, vh, (a.x + b.x) / 2, (a.y + b.y) / 2, d / distPinca);
        // o meio da pinça também arrasta (os dois dedos andando juntos)
        arrastar(cam, (q.x - antes.x) / 2, (q.y - antes.y) / 2);
        distPinca = d;
      }
    };
    const aoSubir = (e: PointerEvent) => {
      const tinha = dedos.delete(e.pointerId);
      canvas.style.cursor = 'grab';
      if (!tinha || !inicio || dedos.size > 0) { if (dedos.size === 0) inicio = null; return; }
      const curto = performance.now() - inicio.t < 600 && andou <= 8;
      const q = local(e);
      inicio = null;
      if (!curto || !pintado) return;
      const alvo = acertar(pintado, q.x, q.y);
      p.current.aoSelecionar(alvo);
      // clicou no agente: a câmera passa a acompanhar (como no protótipo do dono)
      if (alvo?.tipo === 'agente') seguir(cam, alvo.chave);
    };
    const aoRolar = (e: WheelEvent) => {
      e.preventDefault();
      const q = local(e);
      zoomNoPonto(cam, vw, vh, q.x, q.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)));
    };
    canvas.addEventListener('pointerdown', aoDescer);
    canvas.addEventListener('pointermove', aoMover);
    canvas.addEventListener('pointerup', aoSubir);
    canvas.addEventListener('pointercancel', aoSubir);
    canvas.addEventListener('wheel', aoRolar, { passive: false });

    return () => {
      desligar(); obs.disconnect(); sairEventos(); sairComandos();
      document.removeEventListener('visibilitychange', visibilidade);
      canvas.removeEventListener('pointerdown', aoDescer);
      canvas.removeEventListener('pointermove', aoMover);
      canvas.removeEventListener('pointerup', aoSubir);
      canvas.removeEventListener('pointercancel', aoSubir);
      canvas.removeEventListener('wheel', aoRolar);
    };
    // o efeito monta a cena uma vez: tudo que muda chega pelo ref `p`
  }, []);

  return (
    <div ref={caixaRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#f3f2f2' }}>
      {/* touch-action none: sem isto o navegador rouba o gesto e a cena não arrasta no celular */}
      <canvas
        ref={canvasRef}
        aria-label="Escritório virtual"
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab', userSelect: 'none' }}
      />
    </div>
  );
}
