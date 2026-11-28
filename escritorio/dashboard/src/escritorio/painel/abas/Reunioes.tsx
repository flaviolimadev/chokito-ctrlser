/**
 * Aba Reuniões: convocar, acompanhar a reunião que está acontecendo e ler as atas.
 * A reunião em andamento vem do estado global (o pulso atualiza quem está falando a cada 2s);
 * as atas vêm da API e são relidas quando chega evento reuniao.*.
 */
import { useState } from 'react';
import { api } from '../../api';
import type { AgenteResumo, Mensagem, Reuniao, Setor } from '../../contrato';
import { acoes, useAgentes, useEstado, useSetores } from '../../loja';
import { IconeMegafone } from '../../ui/icones';
import { Botao, Carregando, Cartao, Confirmar, Etiqueta, Falha, Kicker, Retrato, Vazio } from '../../ui/kit';
import { dataHora, tempoRelativo, textoDoErro, useLista } from './trabalho.util';
import './trabalho.css';

const ONDE: Record<Reuniao['tipo'], string> = { auditorio: 'Auditório', 'sala-dono': 'Sala do Dono' };

function quemParticipa(r: Reuniao, setores: Setor[]): string {
  if (r.escopo === 'todos') return 'Toda a empresa';
  if (r.escopo.startsWith('setor:')) {
    const chave = r.escopo.slice(6);
    return `Setor ${setores.find((s) => s.chave === chave)?.nome ?? chave}`;
  }
  return 'Participantes escolhidos';
}

function nomes(r: Reuniao, agentes: AgenteResumo[]): string {
  return r.participantes.map((c) => agentes.find((a) => a.chave === c)?.nome ?? c).join(', ');
}

function pessoas(n: number): string { return n === 1 ? '1 pessoa' : `${n} pessoas`; }

/** A transcrição só é buscada quando o dono abre a gaveta: são as mensagens da conversa da reunião. */
function Transcricao({ reuniao }: { reuniao: Reuniao }) {
  const [falas, setFalas] = useState<Mensagem[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  function carregar() {
    if (reuniao.conversa_id === null) return;
    setCarregando(true); setErro(null);
    api.conversas.mensagens(reuniao.conversa_id).then(
      (m) => { setFalas(m); setCarregando(false); },
      (e: unknown) => { setErro(textoDoErro(e)); setCarregando(false); },
    );
  }

  return (
    <details className="evt-gaveta" onToggle={(e) => { if (e.currentTarget.open && falas === null && !carregando) carregar(); }}>
      <summary>Transcrição</summary>
      <div className="miolo">
        {reuniao.conversa_id === null ? <span className="evt-nota">Esta reunião não tem conversa registrada.</span> : null}
        {carregando ? <Carregando texto="Carregando transcrição..." /> : null}
        {erro ? <Falha mensagem={erro} aoTentar={carregar} /> : null}
        {falas && falas.length === 0 ? <span className="evt-nota">Ninguém falou nesta reunião.</span> : null}
        {falas && falas.length > 0 ? (
          <div className="evt-falas">
            {falas.map((m) => (
              <p key={m.id} className={m.autor_tipo === 'dono' || m.autor_tipo === 'pessoa' ? 'evt-fala dono' : 'evt-fala'}>
                <b>{m.autor_nome ?? (m.autor_tipo === 'dono' ? 'Você' : m.autor_tipo === 'sistema' ? 'Sistema' : 'Sem nome')}:</b> {m.texto}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </details>
  );
}

export default function AbaReunioes() {
  const estado = useEstado();
  const setores = useSetores();
  const agentes = useAgentes();
  const { dados, carregando, erro, recarregar } = useLista(() => api.reunioes.listar(30), ['reuniao.']);
  const [encerrar, setEncerrar] = useState<Reuniao | null>(null);

  const atual = estado?.reuniao ?? null;
  // a que está em andamento já aparece no cartão de cima: aqui ficam só as que viraram (ou estão virando) ata
  const atas = (dados ?? []).filter((r) => r.status !== 'andamento' && r.id !== (atual?.status === 'andamento' ? atual.id : -1));
  const falando = atual?.falando_chave ? agentes.find((a) => a.chave === atual.falando_chave) ?? null : null;
  const convocar = () => acoes.abrirModal('convocar-reuniao');

  return (
    <div className="evt">
      <div className="evt-topo">
        <div>
          <h2>Reuniões</h2>
          <span className="evt-nota">{dados ? `${atas.length} ${atas.length === 1 ? 'ata registrada' : 'atas registradas'}` : 'sem dado'}</span>
        </div>
        <Botao variante="primario" icone={<IconeMegafone />} onClick={convocar}>Convocar reunião</Botao>
      </div>

      {atual && atual.status !== 'concluida' ? (
        <div className="evt-aovivo">
          <Kicker>{atual.status === 'encerrando' ? 'Encerrando · a ata está sendo escrita' : 'Reunião em andamento'}</Kicker>
          <span className="pauta">{atual.pauta}</span>
          <span className="dados">
            <span>{ONDE[atual.tipo] ?? atual.tipo}</span>
            <span>{pessoas(atual.participantes.length)}</span>
            <span>{quemParticipa(atual, setores)}</span>
            <span>Começou {tempoRelativo(atual.iniciada_em) ?? 'sem dado'}</span>
          </span>
          <span className="falando">
            {falando ? <><Retrato arte={falando.arte} nome={falando.nome} tamanho={28} />{falando.nome} está falando</> : 'Ninguém está falando agora'}
          </span>
          <div className="evt-acoes">
            <Botao variante="primario" onClick={() => acoes.abrirConversa(atual.tipo === 'sala-dono' ? 'sala-dono' : 'auditorio')}>Abrir chat</Botao>
            <Botao disabled={atual.status === 'encerrando'} onClick={() => setEncerrar(atual)}>Encerrar</Botao>
          </div>
        </div>
      ) : null}

      <section className="evt-secao">
        <div className="evt-secao-topo"><h3>Atas</h3><span className="conta">{dados ? atas.length : ''}</span></div>
        {carregando && !dados ? <Carregando texto="Carregando atas..." /> : null}
        {erro && !dados ? <Falha mensagem={erro} aoTentar={recarregar} /> : null}
        {erro && dados ? <span className="evt-erro">Não foi possível atualizar a lista. {erro}</span> : null}
        {dados && atas.length === 0 ? (
          <Vazio
            titulo="Sem atas por enquanto"
            texto="Nenhuma ata ainda. Convoque uma reunião: a equipe vai até a sala e a ata fica registrada aqui."
            acao={<Botao pequeno variante="primario" onClick={convocar}>Convocar reunião</Botao>}
          />
        ) : null}
        {atas.map((r) => (
          <Cartao key={r.id} className="evt-ata" regua>
            <div className="evt-fila">
              <span className="evt-nota">{dataHora(r.encerrada_em ?? r.iniciada_em) ?? 'sem dado'}</span>
              <Etiqueta>{ONDE[r.tipo] ?? r.tipo}</Etiqueta>
              {r.status === 'encerrando' ? <Etiqueta tom="acento">Escrevendo a ata</Etiqueta> : null}
            </div>
            <span className="pauta">{r.pauta}</span>
            <span className="evt-nota">
              {pessoas(r.participantes.length)} · {quemParticipa(r, setores)}
              {r.participantes.length > 0 ? `: ${nomes(r, agentes)}` : ''}
            </span>
            <details className="evt-gaveta">
              <summary>Ler ata</summary>
              <div className="miolo">
                {r.ata ? <p className="evt-texto">{r.ata}</p> : (
                  <span className="evt-nota">{r.status === 'encerrando' ? 'A ata ainda está sendo escrita.' : 'Esta reunião terminou sem ata registrada.'}</span>
                )}
              </div>
            </details>
            <Transcricao reuniao={r} />
          </Cartao>
        ))}
      </section>

      {encerrar ? (
        <Confirmar
          titulo="Encerrar a reunião?" texto="A equipe volta para as salas e a ata é escrita. As decisões viram demandas e memória."
          rotuloConfirmar="Encerrar reunião" rotuloCancelar="Continuar"
          aoCancelar={() => setEncerrar(null)}
          aoConfirmar={async () => { await api.reunioes.encerrar(encerrar.id); setEncerrar(null); acoes.avisar('Reunião encerrando. A ata chega em instantes.'); recarregar(); }}
        />
      ) : null}
    </div>
  );
}
