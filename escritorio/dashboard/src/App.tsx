import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import arteBruta from './escritorio/arte.gen.json';
import { comEstilo } from './escritorio/arteEstilo';
import './escritorio/casca.css';
import Cena from './escritorio/cena/Cena';
import type { ManifestoArte } from './escritorio/contrato';
import Avisos from './escritorio/hud/Avisos';
import BarraTopo from './escritorio/hud/BarraTopo';
import { acoes, iniciar, inscreverComandos, inscreverEventos, parar, useCarga, useEstado, useUi } from './escritorio/loja';
import Modais from './escritorio/painel/Modais';
import Painel from './escritorio/painel/Painel';
import { emMock } from './escritorio/api';
import { SO_LEITURA } from './escritorio/casa';
import { irParaEntrar, temSessao } from './escritorio/sessao';
import { Carregando, Falha } from './escritorio/ui/kit';

/**
 * Escritório Virtual · cópia fiel da rota "/" do painel de origem (src/routes/index.tsx), sem o roteador
 * do TanStack: no kit a página é uma só. Mesmas peças (barra, cena, painel, chat, modais),
 * cada uma atrás da sua barreira de erro. O servidor é local (escritorio/servidor/api.mjs).
 */

// o JSON gerado pela fábrica de arte segue o formato do contrato; o TypeScript infere tipos mais estreitos
const arte = comEstilo(arteBruta as unknown as ManifestoArte);

// o chat baixa em pedaço separado: a cena aparece mais rápido no celular
const ChatFlutuante = lazy(() => import('./escritorio/chat/ChatFlutuante'));
class Barreira extends Component<{ nome: string; children: ReactNode; discreta?: boolean; aoFalhar?: () => void }, { erro: Error | null }> {
  state = { erro: null as Error | null };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  componentDidCatch(erro: Error) {
    // peça flutuante (chat) não tem onde mostrar a falha: vira aviso rápido
    if (this.props.discreta) acoes.avisar(`${this.props.nome} encontrou um erro e foi fechado. (${erro.message})`, 'erro');
    this.props.aoFalhar?.();
  }
  render() {
    if (!this.state.erro) return this.props.children;
    if (this.props.discreta) return null;
    return (
      <div className="evc-centro evk">
        <Falha mensagem={`${this.props.nome} encontrou um erro. (${this.state.erro.message})`} aoTentar={() => this.setState({ erro: null })} />
      </div>
    );
  }
}

export default function App() {
  // a simulação (?mock=1) dispensa login, e só existe em desenvolvimento: no build emMock() é sempre false
  const comSessao = temSessao() || emMock();
  const estado = useEstado();
  const carga = useCarga();
  const ui = useUi();
  const [zoom, setZoom] = useState<number | null>(null);
  const palco = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!comSessao) { irParaEntrar(); return; }
    iniciar();
    return () => parar();
  }, [comSessao]);

  const aoZoom = useCallback((z: number) => {
    // a cena avisa a cada quadro da animação: só redesenha a casca quando o número exibido muda
    setZoom((a) => (a !== null && Math.round(a * 100) === Math.round(z * 100) ? a : z));
  }, []);

  /**
   * Menos e mais da barra. O contrato da câmera só tem focar, seguir e encaixar, então o passo de
   * zoom entra pela mesma porta que a roda do mouse: um evento de roda no centro do canvas.
   */
  const passoZoom = useCallback((direcao: 1 | -1) => {
    const tela = palco.current?.querySelector('canvas');
    if (!tela) return;
    const r = tela.getBoundingClientRect();
    tela.dispatchEvent(new WheelEvent('wheel', {
      deltaY: direcao > 0 ? -240 : 240, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true,
    }));
  }, []);

  if (!comSessao) return null;

  const naoLidas = estado?.contadores.nao_lidas ?? 0;
  const emReuniao = !!estado?.reuniao && estado.reuniao.status !== 'concluida';

  return (
    <main className="evk evc-raiz" data-painel={ui.painelAberto ? 'aberto' : 'fechado'}>
      <BarraTopo nome={estado?.nome || 'Escritório'} ator={estado?.ator ?? null} motor={estado?.motor ?? null} zoom={zoom} aoZoom={passoZoom} />

      <div className="evc-corpo">
        <section className="evc-palco" ref={palco}>
          {estado ? (
            <Barreira nome="O mapa">
              <Cena
                estado={estado}
                arte={arte}
                selecao={ui.selecao}
                aoSelecionar={acoes.selecionar}
                inscreverEventos={inscreverEventos}
                inscreverComandos={inscreverComandos}
                aoZoom={aoZoom}
              />
            </Barreira>
          ) : (
            <div className="evc-centro">
              {carga.erro
                ? <Falha mensagem={`Não foi possível abrir o escritório. ${carga.erro}`} aoTentar={() => { void acoes.recarregar(); }} />
                : <Carregando texto="Abrindo o escritório..." />}
            </div>
          )}

          {estado && !estado.ligado ? (
            <p className="evc-desligado">Escritório desligado · nada novo é processado até religar no Registro</p>
          ) : null}

          <Avisos zoom={zoom} />

          {/* nesta casa (SO_LEITURA) o chat não aparece: o servidor local só devolve o aviso de que o pedido se faz no terminal */}
          {!SO_LEITURA && !ui.chat.aberto ? (
            <button type="button" className={`evc-fab${emReuniao ? ' reuniao' : ''}`} title="Conversas"
              aria-label={naoLidas ? `Conversas, ${naoLidas} não lidas` : 'Conversas'}
              // reabre onde o dono parou: a conversa anterior continua guardada na loja
              onClick={() => (ui.chat.conversa ? acoes.abrirConversa(ui.chat.conversa.canal, ui.chat.conversa.alvo) : acoes.abrirChat())}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="miter" aria-hidden="true">
                <path d="M4 4h16v12H10l-5 4v-4H4z" />
              </svg>
              {naoLidas > 0 ? <b>{naoLidas > 99 ? '99+' : naoLidas}</b> : null}
            </button>
          ) : null}
        </section>

        <Barreira nome="O painel">
          <Painel />
        </Barreira>
      </div>

      {/* o chat fica sempre montado: ele mesmo decide quando aparece (ui.chat) e segue ouvindo as conversas */}
      {estado && !SO_LEITURA ? (
        <Barreira nome="O chat" discreta aoFalhar={acoes.fecharChat}>
          <Suspense fallback={null}><ChatFlutuante /></Suspense>
        </Barreira>
      ) : null}

      <Modais />
    </main>
  );
}
