/**
 * Kit Modernist: os blocos que toda tela do escritório usa. Estilo em escritorio.css (classes evk-*).
 * Regra de ouro: nenhuma tela desenha botão, campo ou modal na mão. Assim o tema muda em um lugar só.
 */
import { useEffect, useId, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import arteBruta from '../arte.gen.json';
import { comEstilo } from '../arteEstilo';
import type { EstadoAgente, ManifestoArte } from '../contrato';
import { IconeFechar } from './icones';

const arte = comEstilo(arteBruta as unknown as ManifestoArte);

/** Junta classes ignorando o que vier vazio. */
export function cx(...partes: (string | false | null | undefined)[]): string { return partes.filter(Boolean).join(' '); }

/* ───────── Botão ───────── */

export interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: 'primario' | 'secundario' | 'perigo' | 'fantasma';
  bloco?: boolean; pequeno?: boolean;
  /** ícone antes do rótulo. Sem children vira botão quadrado só de ícone (use aria-label). */
  icone?: ReactNode;
  /** trava o botão e troca o rótulo enquanto a ação roda. */
  carregando?: boolean;
}

export function Botao({ variante = 'secundario', bloco, pequeno, icone, carregando, className, children, disabled, type, ...resto }: BotaoProps) {
  const soIcone = !!icone && (children === undefined || children === null || children === false);
  return (
    <button type={type ?? 'button'} disabled={disabled || carregando}
      className={cx('evk-botao', variante, bloco && 'bloco', pequeno && 'pequeno', soIcone && 'so-icone', className)} {...resto}>
      {icone}
      {carregando && !soIcone ? 'Aguarde...' : children}
    </button>
  );
}

/* ───────── Etiqueta, Kicker, Cartão ───────── */

export type TomEtiqueta = 'neutro' | 'acento' | 'cheio' | 'contorno' | 'ok' | 'alerta';

export function Etiqueta({ tom = 'neutro', children, className, title }: { tom?: TomEtiqueta; children: ReactNode; className?: string; title?: string }) {
  return <span className={cx('evk-etiqueta', tom, className)} title={title}>{children}</span>;
}

export function Kicker({ children, neutro, className }: { children: ReactNode; neutro?: boolean; className?: string }) {
  return <span className={cx('evk-kicker', neutro && 'neutro', className)}>{children}</span>;
}

export interface CartaoProps { kicker?: ReactNode; titulo?: ReactNode; children?: ReactNode; aoClicar?: () => void; regua?: boolean; className?: string; rotulo?: string }

export function Cartao({ kicker, titulo, children, aoClicar, regua, className, rotulo }: CartaoProps) {
  const miolo = (
    <>
      {kicker ? <Kicker>{kicker}</Kicker> : null}
      {titulo ? <span className="evk-cartao-titulo">{titulo}</span> : null}
      {children}
    </>
  );
  const classes = cx('evk-cartao', regua && 'regua', aoClicar && 'clicavel', className);
  // cartão clicável é um botão de verdade, para funcionar com teclado e leitor de tela
  if (aoClicar) return <button type="button" className={classes} onClick={aoClicar} aria-label={rotulo}>{miolo}</button>;
  return <div className={classes}>{miolo}</div>;
}

/* ───────── Campos ───────── */

interface Moldura { rotulo?: ReactNode; dica?: ReactNode; erro?: string | null }

function CampoMoldura({ id, rotulo, dica, erro, children }: Moldura & { id: string; children: ReactNode }) {
  return (
    <div className="evk-campo">
      {rotulo ? <label className="rotulo" htmlFor={id}>{rotulo}</label> : null}
      {children}
      {erro ? <span className="erro" role="alert">{erro}</span> : dica ? <span className="dica">{dica}</span> : null}
    </div>
  );
}

export interface CampoProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>, Moldura {
  valor: string; aoMudar: (valor: string) => void;
}

export function Campo({ rotulo, dica, erro, valor, aoMudar, className, id, ...resto }: CampoProps) {
  const proprio = useId();
  const alvo = id ?? proprio;
  return (
    <CampoMoldura id={alvo} rotulo={rotulo} dica={dica} erro={erro}>
      <input id={alvo} className={cx('evk-entrada', className)} value={valor} onChange={(ev) => aoMudar(ev.target.value)} aria-invalid={!!erro} {...resto} />
    </CampoMoldura>
  );
}

export interface AreaTextoProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'>, Moldura {
  valor: string; aoMudar: (valor: string) => void;
}

export function AreaTexto({ rotulo, dica, erro, valor, aoMudar, className, id, ...resto }: AreaTextoProps) {
  const proprio = useId();
  const alvo = id ?? proprio;
  return (
    <CampoMoldura id={alvo} rotulo={rotulo} dica={dica} erro={erro}>
      <textarea id={alvo} className={cx('evk-entrada', className)} value={valor} onChange={(ev) => aoMudar(ev.target.value)} aria-invalid={!!erro} {...resto} />
    </CampoMoldura>
  );
}

export interface SelecaoProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'>, Moldura {
  valor: string; aoMudar: (valor: string) => void;
  opcoes: { valor: string; rotulo: string }[];
  /** primeira opção sem valor (ex.: "Escolha um setor"). */
  vazio?: string;
}

export function Selecao({ rotulo, dica, erro, valor, aoMudar, opcoes, vazio, className, id, ...resto }: SelecaoProps) {
  const proprio = useId();
  const alvo = id ?? proprio;
  return (
    <CampoMoldura id={alvo} rotulo={rotulo} dica={dica} erro={erro}>
      <select id={alvo} className={cx('evk-entrada', className)} value={valor} onChange={(ev) => aoMudar(ev.target.value)} {...resto}>
        {vazio !== undefined ? <option value="">{vazio}</option> : null}
        {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
    </CampoMoldura>
  );
}

export function Alternador({ ligado, aoMudar, rotulo, desativado }: { ligado: boolean; aoMudar: (ligado: boolean) => void; rotulo?: ReactNode; desativado?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} disabled={desativado} className="evk-alternador" onClick={() => aoMudar(!ligado)}>
      <span className="trilho" />
      {rotulo ? <span>{rotulo}</span> : null}
    </button>
  );
}

/* ───────── Abas ───────── */

export interface ItemAba<T extends string> { id: T; rotulo: ReactNode; icone?: ReactNode; contagem?: number | null }

export function Abas<T extends string>({ abas, ativa, aoMudar, cheia, className }: { abas: ItemAba<T>[]; ativa: T; aoMudar: (id: T) => void; cheia?: boolean; className?: string }) {
  return (
    <div role="tablist" className={cx('evk-abas', cheia && 'cheia', className)}>
      {abas.map((a) => (
        <button key={a.id} type="button" role="tab" aria-selected={a.id === ativa} className="evk-aba" onClick={() => aoMudar(a.id)}>
          {a.icone}{a.rotulo}
          {a.contagem ? <Etiqueta tom="cheio">{a.contagem}</Etiqueta> : null}
        </button>
      ))}
    </div>
  );
}

/* ───────── Modal e Confirmar ───────── */

export interface ModalProps { titulo: ReactNode; kicker?: ReactNode; aoFechar: () => void; children: ReactNode; acoes?: ReactNode; largo?: boolean }

export function Modal({ titulo, kicker, aoFechar, children, acoes, largo }: ModalProps) {
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', tecla);
    // trava a rolagem da página por baixo enquanto o modal está aberto
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = antes; };
  }, [aoFechar]);
  return (
    <div className="evk evk-modal-fundo" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) aoFechar(); }}>
      <div className={cx('evk-modal', largo && 'largo')} role="dialog" aria-modal="true">
        <div className="evk-modal-topo">
          <div style={{ flex: 1, minWidth: 0 }}>
            {kicker ? <Kicker>{kicker}</Kicker> : null}
            <h2>{titulo}</h2>
          </div>
          <Botao variante="fantasma" icone={<IconeFechar />} aria-label="Fechar" onClick={aoFechar} />
        </div>
        <div className="evk-modal-corpo">{children}</div>
        {acoes ? <div className="evk-modal-acoes">{acoes}</div> : null}
      </div>
    </div>
  );
}

export interface ConfirmarProps {
  titulo: ReactNode; texto?: ReactNode; rotuloConfirmar?: string; rotuloCancelar?: string; perigo?: boolean;
  aoConfirmar: () => void | Promise<void>; aoCancelar: () => void;
}

/** Pergunta antes de uma ação que não tem volta. Se aoConfirmar falhar, mostra o erro e continua aberto. */
export function Confirmar({ titulo, texto, rotuloConfirmar = 'Confirmar', rotuloCancelar = 'Cancelar', perigo, aoConfirmar, aoCancelar }: ConfirmarProps) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const confirmar = async () => {
    setOcupado(true); setErro(null);
    try { await aoConfirmar(); } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível concluir.'); } finally { setOcupado(false); }
  };
  return (
    <Modal titulo={titulo} kicker={perigo ? 'Atenção' : 'Confirmação'} aoFechar={aoCancelar}
      acoes={<>
        <Botao variante={perigo ? 'perigo' : 'primario'} carregando={ocupado} onClick={confirmar}>{rotuloConfirmar}</Botao>
        <Botao onClick={aoCancelar} disabled={ocupado}>{rotuloCancelar}</Botao>
      </>}>
      {texto ? <p style={{ margin: 0, fontSize: 14 }}>{texto}</p> : null}
      {erro ? <span className="evk-entrar-erro" role="alert">{erro}</span> : null}
    </Modal>
  );
}

/* ───────── Retrato ───────── */

/** Iniciais para quando não há arte: primeira letra do primeiro e do último nome. */
export function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}

export interface RetratoProps { arte: string | null | undefined; nome: string; tamanho?: number; estado?: EstadoAgente; className?: string }

export function Retrato({ arte: chave, nome, tamanho = 40, estado, className }: RetratoProps) {
  const item = chave ? arte.retratos[chave] : undefined;
  // se a imagem não carregar (arte ainda não gerada), cai nas iniciais em vez de mostrar ícone quebrado
  const [falhou, setFalhou] = useState(false);
  return (
    <span className={cx('evk-retrato', className)} style={{ width: tamanho, height: tamanho, fontSize: Math.max(10, Math.round(tamanho * 0.36)) }} title={nome}>
      {item && !falhou
        ? <img src={item.src} alt={nome} width={tamanho} height={tamanho} loading="lazy" decoding="async" onError={() => setFalhou(true)} />
        : <span aria-label={nome}>{iniciais(nome)}</span>}
      {estado && estado !== 'livre' ? <span className={cx('ponto', estado)} /> : null}
    </span>
  );
}

/* ───────── Barra, estados de lista, Linha ───────── */

export function Barra({ valor, max = 100, rotulo, texto }: { valor: number; max?: number; rotulo?: ReactNode; texto?: ReactNode }) {
  const pct = max > 0 && Number.isFinite(valor) ? Math.min(100, Math.max(0, (valor / max) * 100)) : 0;
  return (
    <div>
      {rotulo || texto ? <div className="evk-barra-rotulo"><span>{rotulo}</span><span className="evk-mudo">{texto}</span></div> : null}
      <div className="evk-barra" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/** Lista vazia. A frase deve dizer o que fazer para a lista deixar de ser vazia. */
export function Vazio({ titulo, texto, acao, erro }: { titulo: ReactNode; texto?: ReactNode; acao?: ReactNode; erro?: boolean }) {
  return (
    <div className={cx('evk-vazio', erro && 'erro')} role={erro ? 'alert' : undefined}>
      <span className="titulo">{titulo}</span>
      {texto ? <p className="texto">{texto}</p> : null}
      {acao}
    </div>
  );
}

/** Estado de erro de uma lista, com o botão de tentar de novo. */
export function Falha({ mensagem, aoTentar }: { mensagem: string; aoTentar?: () => void }) {
  return <Vazio erro titulo="Não foi possível carregar" texto={mensagem} acao={aoTentar ? <Botao pequeno onClick={aoTentar}>Tentar de novo</Botao> : undefined} />;
}

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return <div className="evk-carregando" role="status"><span className="quadro" />{texto}</div>;
}

/** Rótulo e valor. Sem valor mostra "sem dado": número inventado nunca aparece. */
export function Linha({ rotulo, valor }: { rotulo: ReactNode; valor: ReactNode | null | undefined }) {
  const semDado = valor === null || valor === undefined || valor === '';
  return (
    <div className="evk-linha">
      <span className="rotulo">{rotulo}</span>
      <span className={cx('valor', semDado && 'evk-mudo')}>{semDado ? 'sem dado' : valor}</span>
    </div>
  );
}

export function Regua() { return <hr className="evk-regua" />; }
