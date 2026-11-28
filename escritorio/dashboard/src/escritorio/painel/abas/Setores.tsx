/**
 * Aba Setores. Sem seleção mostra os cartões (setores e salas). Com seleção vira o detalhe do setor
 * ou a ficha do agente: a cena e o painel compartilham a mesma seleção da loja, então clicar em um
 * boneco no mapa abre exatamente esta tela.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { SO_LEITURA } from '../../casa';
import type { AgenteResumo, Convivencia, Setor } from '../../contrato';
import { acoes, useAgentes, useCarga, useEstado, useSetores, useUi } from '../../loja';
import { IconeBusca } from '../../ui/icones';
import { Barra, Botao, Campo, Carregando, Cartao, Falha, Kicker, Vazio } from '../../ui/kit';
import AgenteFicha from './AgenteFicha';
import Cortex from './Cortex';
import SetorDetalhe from './SetorDetalhe';
import { Secao } from './setoresApoio';
import './setores.css';

const TEMAS: Record<Convivencia['tema'], string> = {
  'sem-tema': 'Sem tema', natal: 'Natal', 'ano-novo': 'Ano novo', carnaval: 'Carnaval', pascoa: 'Páscoa',
  'festa-junina': 'Festa junina', halloween: 'Halloween', aniversario: 'Aniversário',
};

/** busca sem acento e sem caixa, para "criacao" achar "Criação". */
function normal(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function CartaoSetor({ setor, equipe }: { setor: Setor; equipe: AgenteResumo[] }) {
  const trabalhando = equipe.filter((a) => a.estado === 'trabalhando').length;
  // variável CSS em vez de cor fixa: a faixa lateral e a barra usam a cor que veio do banco
  const estilo = { '--evs-cor': setor.cor || undefined } as CSSProperties;
  return (
    <div style={estilo}>
      <Cartao className="evs-setor" aoClicar={() => acoes.selecionar({ tipo: 'setor', chave: setor.chave })} rotulo={`Abrir ${setor.nome}`}>
        <span className="evs-setor-meta">
          <Kicker>{setor.tipo === 'sala' ? 'Sala' : 'Setor'}</Kicker>
          <span className="evs-nota">{equipe.length === 1 ? '1 pessoa' : `${equipe.length} pessoas`}</span>
        </span>
        <span className="evk-cartao-titulo">{setor.nome}</span>
        {setor.descricao ? <span className="evs-setor-desc">{setor.descricao}</span> : null}
        {equipe.length
          ? <Barra rotulo="atividade" valor={trabalhando} max={equipe.length} texto={`${Math.round((trabalhando / equipe.length) * 100)}% · ${trabalhando} de ${equipe.length}`} />
          : <span className="evs-nota">atividade: sem equipe</span>}
      </Cartao>
    </div>
  );
}

function Lista() {
  const estado = useEstado();
  const { carregando, erro } = useCarga();
  const setores = useSetores();
  const agentes = useAgentes();
  const [busca, setBusca] = useState('');

  const equipes = useMemo(() => {
    const mapa = new Map<string, AgenteResumo[]>();
    for (const a of agentes) {
      if (a.status !== 'ativo') continue;
      const lista = mapa.get(a.setor_chave);
      if (lista) lista.push(a); else mapa.set(a.setor_chave, [a]);
    }
    return mapa;
  }, [agentes]);

  const ativos = useMemo(() => setores.filter((s) => s.ativo).sort((a, b) => a.ordem - b.ordem), [setores]);
  const filtrados = useMemo(() => {
    const termo = normal(busca.trim());
    if (!termo) return ativos;
    // a busca também acha o setor pelo nome ou cargo de quem trabalha nele
    return ativos.filter((s) => normal(`${s.nome} ${s.descricao}`).includes(termo)
      || (equipes.get(s.chave) ?? []).some((a) => normal(`${a.nome} ${a.cargo}`).includes(termo)));
  }, [ativos, busca, equipes]);

  if (!estado) {
    if (erro) return <div className="evk evs"><Falha mensagem={erro} aoTentar={() => { void acoes.recarregar(); }} /></div>;
    return <div className="evk evs"><Carregando texto={carregando ? 'Carregando os setores...' : 'Aguardando o escritório...'} /></div>;
  }

  const comuns = filtrados.filter((s) => s.tipo !== 'sala');
  const salas = filtrados.filter((s) => s.tipo === 'sala');
  const podeCriar = !SO_LEITURA && (estado.ator.tipo === 'dono' || estado.ator.permissoes.includes('rh'));
  const conv = estado.convivencia;

  return (
    <div className="evk evs evs-raiz">
      {!busca.trim() ? <Cortex /> : null}
      <Campo aria-label="Buscar setor, sala ou pessoa" placeholder="Buscar setor, sala ou pessoa" valor={busca} aoMudar={setBusca} type="search" />

      {!ativos.length ? (
        <Vazio titulo="Nenhum setor ainda" texto="Crie o primeiro setor para a empresa começar a ganhar forma no mapa."
          acao={podeCriar ? <Botao pequeno variante="primario" onClick={() => acoes.abrirModal('novo-setor')}>Novo setor</Botao> : undefined} />
      ) : !filtrados.length ? (
        <Vazio titulo="Nada encontrado" texto={`Nenhum setor, sala ou pessoa combina com "${busca.trim()}".`} acao={<Botao pequeno icone={<IconeBusca tamanho={14} />} onClick={() => setBusca('')}>Limpar busca</Botao>} />
      ) : null}

      {comuns.length ? (
        <Secao titulo={`Setores · ${comuns.length}`} nota="atividade = % da equipe trabalhando">
          <div className="evs-grade">{comuns.map((s) => <CartaoSetor key={s.chave} setor={s} equipe={equipes.get(s.chave) ?? []} />)}</div>
        </Secao>
      ) : null}

      {salas.length ? (
        <Secao titulo={`Salas · ${salas.length}`}>
          <div className="evs-grade">{salas.map((s) => <CartaoSetor key={s.chave} setor={s} equipe={equipes.get(s.chave) ?? []} />)}</div>
        </Secao>
      ) : null}

      {/* decorar a convivência e a roda diária dependem de escrita e de rotina que o servidor local não tem */}
      {!SO_LEITURA && !busca.trim() ? (
        <Cartao regua kicker="Área de convivência" titulo={`Tema: ${TEMAS[conv.tema] ?? conv.tema}`}>
          <span className="evs-setor-desc">Decore o espaço para datas especiais. A decoração aparece no mapa. Todo dia às {conv.hora || 'sem dado'} quem está livre se reúne lá para trocar o que aprendeu.</span>
          <span className="evs-nota">{conv.ativa ? `Roda em andamento · ${conv.participantes.length} na sala` : 'Nenhuma roda agora'}</span>
          <div className="evs-form-acoes"><Botao pequeno onClick={() => acoes.abrirAba('memoria')}>Decorar</Botao></div>
        </Cartao>
      ) : null}
    </div>
  );
}

export default function AbaSetores() {
  const { selecao } = useUi();
  if (selecao?.tipo === 'setor') return <SetorDetalhe chave={selecao.chave} />;
  if (selecao?.tipo === 'agente') return <AgenteFicha chave={selecao.chave} />;
  return <Lista />;
}
