/**
 * Aba Demandas: tudo que foi pedido ao escritório, agrupado pelo ponto em que está.
 * A ordem dos grupos segue o caminho real de uma demanda (triagem do Diretor, fila do setor,
 * andamento, aguardando o dono, concluída), para o dono ler de cima para baixo o que pede atenção.
 */
import { useMemo, useState } from 'react';
import { api } from '../../api';
import type { AgenteResumo, Demanda, Setor, StatusDemanda } from '../../contrato';
import { acoes, useAgentes, useSetores } from '../../loja';
import { IconeMais } from '../../ui/icones';
import { Botao, Carregando, Etiqueta, Falha, Retrato, Vazio } from '../../ui/kit';
import DemandaDetalhe from './DemandaDetalhe';
import { ROTULO_ORIGEM, marco, tempoRelativo, useLista } from './trabalho.util';
import './trabalho.css';

interface Grupo { id: string; rotulo: string; status: StatusDemanda[]; vazio: string; limite?: number }

/** "nova" ainda não passou pelo Diretor, por isso fica junto da triagem. */
const GRUPOS: Grupo[] = [
  { id: 'triagem', rotulo: 'Triagem', status: ['nova', 'triagem'], vazio: 'Nada esperando o Diretor Geral.' },
  { id: 'fila', rotulo: 'Fila', status: ['fila'], vazio: 'Nenhuma demanda na fila.' },
  { id: 'andamento', rotulo: 'Em andamento', status: ['andamento'], vazio: 'Ninguém está executando demanda agora.' },
  { id: 'aguardando', rotulo: 'Aguardando você', status: ['aguardando'], vazio: 'Nenhum agente esperando resposta sua.' },
  // só as recentes: o histórico completo de cada setor fica no detalhe do setor e no Registro
  { id: 'concluidas', rotulo: 'Concluídas (recentes)', status: ['concluida'], vazio: 'Nenhuma demanda concluída ainda.', limite: 15 },
  { id: 'falhas', rotulo: 'Falhas', status: ['falhou'], vazio: 'Nenhuma falha.' },
];

function LinhaDemanda({ demanda, setores, agentes, aoAbrir }: { demanda: Demanda; setores: Setor[]; agentes: AgenteResumo[]; aoAbrir: (id: number) => void }) {
  const setor = setores.find((s) => s.chave === demanda.setor_chave) ?? null;
  const agente = agentes.find((a) => a.chave === demanda.agente_chave) ?? null;
  return (
    <button type="button" className="evt-item" onClick={() => aoAbrir(demanda.id)}>
      <span className="titulo">{demanda.titulo}</span>
      <span className="evt-meta">
        {setor ? <Etiqueta>{setor.nome}</Etiqueta> : <Etiqueta tom="contorno">Sem setor</Etiqueta>}
        {agente ? (
          <span className="quem"><Retrato arte={agente.arte} nome={agente.nome} tamanho={22} />{agente.nome}</span>
        ) : (
          <span>{demanda.agente_chave ?? 'Sem responsável'}</span>
        )}
        <span>{ROTULO_ORIGEM[demanda.origem] ?? demanda.origem}</span>
        <span className="fim">{tempoRelativo(marco(demanda)) ?? 'sem dado'}</span>
      </span>
    </button>
  );
}

export default function AbaDemandas() {
  const setores = useSetores();
  const agentes = useAgentes();
  const [aberta, setAberta] = useState<number | null>(null);
  const { dados, carregando, erro, recarregar } = useLista(() => api.demandas.listar({ limite: 200 }), ['demanda.']);

  const grupos = useMemo(() => {
    const todas = dados ?? [];
    return GRUPOS.map((g) => {
      const itens = todas
        .filter((d) => g.status.includes(d.status))
        .sort((a, b) => new Date(marco(b)).getTime() - new Date(marco(a)).getTime());
      return { ...g, total: itens.length, itens: g.limite ? itens.slice(0, g.limite) : itens };
    });
  }, [dados]);

  if (aberta !== null) {
    return <DemandaDetalhe id={aberta} aoVoltar={() => { setAberta(null); recarregar(); }} aoAbrir={setAberta} />;
  }

  const abertas = (dados ?? []).filter((d) => !['concluida', 'falhou', 'cancelada'].includes(d.status)).length;

  return (
    <div className="evt">
      <div className="evt-topo">
        <div>
          <h2>Demandas</h2>
          <span className="evt-nota">{dados ? `${abertas} em aberto` : 'sem dado'}</span>
        </div>
        <Botao variante="primario" icone={<IconeMais />} onClick={() => acoes.abrirModal('nova-demanda')}>Nova demanda</Botao>
      </div>

      {carregando && !dados ? <Carregando texto="Carregando demandas..." /> : null}
      {erro && !dados ? <Falha mensagem={erro} aoTentar={recarregar} /> : null}
      {erro && dados ? <span className="evt-erro">Não foi possível atualizar a lista. {erro}</span> : null}

      {dados && dados.length === 0 ? (
        <Vazio
          titulo="Nenhuma demanda ainda"
          texto="Peça algo ao escritório: o Diretor Geral lê, decide o setor e a equipe executa. Tudo aparece aqui."
          acao={<Botao pequeno variante="primario" onClick={() => acoes.abrirModal('nova-demanda')}>Nova demanda</Botao>}
        />
      ) : null}

      {dados && dados.length > 0 ? grupos.map((g) => (
        <section className="evt-secao" key={g.id}>
          <div className="evt-secao-topo">
            <h3>{g.rotulo}</h3>
            <span className="conta">{g.total}</span>
          </div>
          {g.itens.length === 0 ? <span className="evt-secao-vazia">{g.vazio}</span> : (
            <div className="evt-lista">
              {g.itens.map((d) => <LinhaDemanda key={d.id} demanda={d} setores={setores} agentes={agentes} aoAbrir={setAberta} />)}
            </div>
          )}
          {g.limite && g.total > g.itens.length ? <span className="evt-nota">Mostrando as {g.itens.length} mais recentes de {g.total}.</span> : null}
        </section>
      )) : null}
    </div>
  );
}
