/**
 * Balão de mensagem do chat e o desenho do texto do agente.
 * O texto NUNCA entra como HTML: é quebrado em pedaços e cada pedaço vira um elemento React.
 * Assim nada do que o agente escreve consegue injetar marcação na página.
 */
import { Fragment, memo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../api';
import type { AgenteResumo, Mensagem } from '../contrato';
import { acoes } from '../loja';
import { IconePasta } from '../ui/icones';
import { Retrato, cx } from '../ui/kit';

/* ───────── texto rico simples ───────── */

/** Negrito com dois asteriscos e código curto com uma crase. O resto sai como texto puro. */
function emLinha(texto: string, base: string): ReactNode[] {
  const partes = texto.split(/(\*\*[^*\n]+?\*\*|`[^`\n]+?`)/g);
  return partes.filter((p) => p !== '').map((p, i) => {
    if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) return <strong key={`${base}n${i}`}>{p.slice(2, -2)}</strong>;
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) return <code key={`${base}c${i}`} className="evc-cod">{p.slice(1, -1)}</code>;
    return <Fragment key={`${base}t${i}`}>{p}</Fragment>;
  });
}

const MARCA = /^\s*[-*•]\s+(.*)$/;
const NUMERO = /^\s*\d{1,3}[.)]\s+(.*)$/;

/** Parágrafos e listas de um trecho sem bloco de código. */
function blocosDeTexto(trecho: string, base: string): ReactNode[] {
  const saida: ReactNode[] = [];
  const linhas = trecho.split('\n');
  let solto: string[] = [];
  let itens: string[] = [];
  let ordenada = false;
  const fecharSolto = () => {
    if (!solto.length) return;
    // linhas vazias nas pontas não viram espaço morto no balão
    const texto = solto.join('\n').replace(/^\n+|\n+$/g, '');
    if (texto) saida.push(<p key={`${base}p${saida.length}`} className="evc-par">{emLinha(texto, `${base}p${saida.length}`)}</p>);
    solto = [];
  };
  const fecharLista = () => {
    if (!itens.length) return;
    const chave = `${base}l${saida.length}`;
    const filhos = itens.map((t, i) => <li key={i}>{emLinha(t, `${chave}i${i}`)}</li>);
    saida.push(ordenada ? <ol key={chave} className="evc-lista">{filhos}</ol> : <ul key={chave} className="evc-lista">{filhos}</ul>);
    itens = [];
  };
  for (const linha of linhas) {
    const m = MARCA.exec(linha);
    const n = m ? null : NUMERO.exec(linha);
    if (m || n) {
      fecharSolto();
      // trocou de tipo no meio: fecha a lista anterior para não misturar marcador com número
      if (itens.length && ordenada !== !!n) fecharLista();
      ordenada = !!n;
      itens.push((m ?? n)![1]);
    } else {
      fecharLista();
      solto.push(linha);
    }
  }
  fecharSolto(); fecharLista();
  return saida;
}

/** Texto do agente: preserva quebras de linha, listas simples, negrito e blocos de três crases. */
export const TextoRico = memo(function TextoRico({ texto }: { texto: string }) {
  // índice ímpar = miolo de um bloco de código. Bloco ainda aberto (texto parcial) também cai aqui.
  const pedacos = texto.split('```');
  return (
    <>
      {pedacos.map((p, i) => {
        if (i % 2 === 1) {
          // a primeira linha do bloco costuma ser só o nome da linguagem: não faz parte do código
          const corpo = p.replace(/^[a-zA-Z0-9_+-]*\n/, '').replace(/\n$/, '');
          return corpo ? <pre key={i} className="evc-bloco"><code>{corpo}</code></pre> : null;
        }
        return <Fragment key={i}>{blocosDeTexto(p, `b${i}`)}</Fragment>;
      })}
    </>
  );
});

/* ───────── datas ───────── */

export function horaCurta(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function chaveDoDia(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function rotuloDoDia(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hoje = new Date();
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (chaveDoDia(iso) === chaveDoDia(hoje.toISOString())) return 'Hoje';
  if (chaveDoDia(iso) === chaveDoDia(ontem.toISOString())) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: d.getFullYear() === hoje.getFullYear() ? undefined : 'numeric' });
}

/* ───────── anexo ───────── */

function Anexo({ anexo }: { anexo: Mensagem['anexos'][number] }) {
  const [abrindo, setAbrindo] = useState(false);
  const abrir = async () => {
    setAbrindo(true);
    try {
      const c = await api.arquivos.conteudo(anexo.arquivo_id);
      if (c.url) window.open(c.url, '_blank', 'noopener,noreferrer');
      else acoes.avisar(`${anexo.nome} não tem endereço para abrir.`, 'erro');
    } catch (e) {
      acoes.avisar(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.', 'erro');
    } finally { setAbrindo(false); }
  };
  return (
    <button type="button" className="evc-anexo" onClick={abrir} disabled={abrindo}>
      <IconePasta tamanho={16} />
      <span className="nome">{anexo.nome}</span>
      <span className="tipo">{abrindo ? 'abrindo...' : anexo.tipo}</span>
    </button>
  );
}

/* ───────── balão ───────── */

export interface BalaoProps {
  mensagem: Mensagem;
  /** true quando a mensagem é de quem está usando o painel (vai à direita). */
  minha: boolean;
  /** conversa de grupo: mostra retrato, nome e cargo de quem fala. */
  grupo: boolean;
  autor: AgenteResumo | null;
  /** nome de quem responde, para o "está digitando" quando a mensagem não traz autor. */
  nomePadrao: string;
  /** mensagem do dono que ainda está indo para o servidor. */
  enviando?: boolean;
  aoReenviar?: () => void;
}

export const Balao = memo(function Balao({ mensagem: m, minha, grupo, autor, nomePadrao, enviando, aoReenviar }: BalaoProps) {
  if (m.autor_tipo === 'sistema') return <div className="evc-sistema">{m.texto}</div>;
  const nome = autor?.nome ?? m.autor_nome ?? nomePadrao;
  const pendente = m.estado === 'pendente' && !minha;
  const erro = m.estado === 'erro';
  return (
    <div className={cx('evc-linha-msg', minha ? 'minha' : 'dele', erro && 'erro')}>
      {grupo && !minha ? <Retrato arte={autor?.arte} nome={nome} tamanho={28} className="evc-msg-retrato" /> : null}
      <div className="evc-balao">
        {grupo && !minha ? <span className="evc-quem">{nome}{autor?.cargo ? ` · ${autor.cargo}` : ''}</span> : null}
        {pendente ? (
          <>
            {m.texto ? <TextoRico texto={m.texto} /> : null}
            <span className="evc-digitando" role="status">
              <span className="pts" aria-hidden="true"><i /><i /><i /></span>
              {nome} está {grupo ? 'falando' : 'digitando'}...
            </span>
          </>
        ) : erro ? (
          <>
            {minha && m.texto ? <p className="evc-par">{m.texto}</p> : null}
            <span className="evc-erro-motivo" role="alert">{minha ? 'Não foi enviada.' : (m.texto || 'A resposta falhou.')}</span>
            {aoReenviar ? <button type="button" className="evc-reenviar" onClick={aoReenviar}>Reenviar</button> : null}
          </>
        ) : minha ? <p className="evc-par">{m.texto}</p> : <TextoRico texto={m.texto} />}
        {m.anexos?.length ? <div className="evc-anexos">{m.anexos.map((a) => <Anexo key={a.arquivo_id} anexo={a} />)}</div> : null}
        {!pendente ? <span className="evc-hora">{enviando ? 'enviando...' : horaCurta(m.criado_em)}</span> : null}
      </div>
    </div>
  );
});
