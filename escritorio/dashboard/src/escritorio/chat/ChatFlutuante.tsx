/**
 * Chat flutuante: o canal principal do dono, no computador e no celular.
 * Fechado não aparece (quem abre é o botão redondo da casca). Aberto é uma janela (desktop) ou a tela inteira (celular).
 */
import { useEffect, useRef } from 'react';
import { acoes, useUi } from '../loja';
import Conversa from './Conversa';
import Lista from './Lista';
import './chat.css';

/**
 * No celular o teclado virtual cobre a parte de baixo da tela sem mudar a altura do layout.
 * O visualViewport diz o tamanho que sobrou: a janela do chat se ajusta a ele para o campo de
 * texto ficar sempre visível acima do teclado.
 */
function useAreaVisivel(alvo: React.RefObject<HTMLDivElement | null>, ativo: boolean): void {
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const el = alvo.current;
    if (!ativo || !vv || !el) return;
    const ajustar = () => {
      el.style.setProperty('--evc-vv-h', `${Math.round(vv.height)}px`);
      el.style.setProperty('--evc-vv-topo', `${Math.round(vv.offsetTop)}px`);
    };
    ajustar();
    vv.addEventListener('resize', ajustar);
    vv.addEventListener('scroll', ajustar);
    return () => { vv.removeEventListener('resize', ajustar); vv.removeEventListener('scroll', ajustar); };
  }, [alvo, ativo]);
}

export default function ChatFlutuante() {
  const { chat } = useUi();
  const janela = useRef<HTMLDivElement | null>(null);
  useAreaVisivel(janela, chat.aberto);

  // Esc fecha o chat, a não ser que haja um modal por cima (o modal trata o próprio Esc)
  useEffect(() => {
    if (!chat.aberto) return;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !document.querySelector('.evk-modal-fundo')) acoes.fecharChat();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [chat.aberto]);

  // fechado não desenha nada: o botão redondo de conversas é da casca (routes/index.tsx), dentro do palco
  if (!chat.aberto) return null;

  return (
    <div ref={janela} className="evk evc-janela" role="dialog" aria-label="Conversas">
      {chat.conversa
        // a chave força uma conversa nova do zero ao trocar de pessoa (sem mensagens da anterior piscando)
        ? <Conversa key={`${chat.conversa.canal}:${chat.conversa.alvo ?? ''}`} canal={chat.conversa.canal} alvo={chat.conversa.alvo}
            aoVoltar={acoes.abrirChat} aoFechar={acoes.fecharChat} />
        : <Lista aoAbrir={acoes.abrirConversa} aoFechar={acoes.fecharChat} />}
    </div>
  );
}
