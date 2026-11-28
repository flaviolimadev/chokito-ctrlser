/**
 * Convivência: onde os agentes ociosos se encontram todo dia para trocar aprendizado.
 * O estado (tema, pôster, hora, quem está na roda) vem do pulso do escritório, então esta tela
 * não busca nada sozinha: só edita e manda rodar.
 */
import { useEffect, useState } from 'react';
import { api } from '../../api';
import type { Convivencia } from '../../contrato';
import { acoes, useAgentes, useEstado } from '../../loja';
import { IconePlay } from '../../ui/icones';
import { AreaTexto, Botao, Campo, Carregando, Etiqueta, Kicker, Retrato, Vazio } from '../../ui/kit';
import { FUSO, instanteNoFuso } from '../../fuso';

export const TEMAS: { valor: Convivencia['tema']; rotulo: string }[] = [
  { valor: 'sem-tema', rotulo: 'Sem tema' },
  { valor: 'natal', rotulo: 'Natal' },
  { valor: 'ano-novo', rotulo: 'Ano Novo' },
  { valor: 'carnaval', rotulo: 'Carnaval' },
  { valor: 'pascoa', rotulo: 'Páscoa' },
  { valor: 'festa-junina', rotulo: 'Festa Junina' },
  { valor: 'halloween', rotulo: 'Halloween' },
  { valor: 'aniversario', rotulo: 'Aniversário' },
];

const ANO_FUSO = new Intl.DateTimeFormat('en-US', { timeZone: FUSO, year: 'numeric' });

/** Quanto falta para 1 de janeiro no fuso da cena. */
export function ateOAnoNovo(agora: number): { ano: number; dias: number; horas: number; minutos: number; segundos: number } {
  const ano = Number(ANO_FUSO.format(new Date(agora))) + 1;
  const falta = Math.max(0, Math.floor((instanteNoFuso(ano, 0, 1, 0, 0) - agora) / 1000));
  return { ano, dias: Math.floor(falta / 86400), horas: Math.floor((falta % 86400) / 3600), minutos: Math.floor((falta % 3600) / 60), segundos: falta % 60 };
}

const dois = (n: number) => String(n).padStart(2, '0');

function Contagem() {
  // começa null para o servidor e o navegador renderizarem a mesma coisa (o relógio só existe no cliente)
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    setAgora(Date.now());
    const t = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const c = agora === null ? null : ateOAnoNovo(agora);
  return (
    <div className="evm-contagem" role="timer" aria-label={c ? `Faltam ${c.dias} dias, ${c.horas} horas e ${c.minutos} minutos para ${c.ano}` : 'Contagem para o fim do ano'}>
      <Kicker>{c ? `Contagem para ${c.ano}` : 'Contagem para o fim do ano'}</Kicker>
      <div className="evm-contagem-grade" aria-hidden="true">
        <div><strong>{c ? c.dias : '··'}</strong><span>dias</span></div>
        <div><strong>{c ? dois(c.horas) : '··'}</strong><span>horas</span></div>
        <div><strong>{c ? dois(c.minutos) : '··'}</strong><span>minutos</span></div>
        <div><strong>{c ? dois(c.segundos) : '··'}</strong><span>segundos</span></div>
      </div>
      <p>Até a virada de 1 de janeiro, no horário da cena. A mesma contagem aparece na placa da sala de Convivência.</p>
    </div>
  );
}

export function SecaoConvivencia() {
  const estado = useEstado();
  const agentes = useAgentes();
  const conv = estado?.convivencia ?? null;
  const [banner, setBanner] = useState('');
  const [hora, setHora] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);

  // quando o servidor muda (outra aba, outro aparelho), o rascunho acompanha
  useEffect(() => { if (conv) { setBanner(conv.banner ?? ''); setHora(conv.hora ?? ''); } }, [conv?.banner, conv?.hora]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!estado || !conv) return <Carregando texto="Carregando a convivência..." />;
  const dono = estado.ator.tipo === 'dono';

  async function definir(d: Partial<Pick<Convivencia, 'tema' | 'banner' | 'hora'>>, marca: string, ok: string) {
    setOcupado(marca);
    try { await api.convivencia.definir(d); await acoes.recarregar(); acoes.avisar(ok); }
    catch (e) { acoes.avisar(e instanceof Error ? e.message : 'Não foi possível salvar a convivência.', 'erro'); }
    finally { setOcupado(null); }
  }
  async function rodar() {
    setOcupado('rodar');
    try {
      const r = await api.convivencia.rodar();
      acoes.avisar(typeof r.grupos === 'number'
        ? (r.grupos > 0 ? `Roda iniciada com ${r.grupos} ${r.grupos === 1 ? 'grupo' : 'grupos'}.` : 'Ninguém está ocioso agora. A roda não foi formada.')
        : 'Roda de convivência pedida.');
    } catch (e) { acoes.avisar(e instanceof Error ? e.message : 'Não foi possível rodar a convivência.', 'erro'); }
    finally { setOcupado(null); }
  }

  const horaValida = /^\d{2}:\d{2}$/.test(hora);
  const naRoda = conv.participantes.map((chave) => ({ chave, agente: agentes.find((a) => a.chave === chave) ?? null }));

  return (
    <div className="evm-lista" style={{ gap: 16 }}>
      <Contagem />

      <p className="evm-aviso">
        Todo dia, na hora marcada, os agentes que estão ociosos vão para a sala de Convivência e conversam em roda.
        Cada um conta o que fez, o que aprendeu e o que dá para fazer de um jeito mais prático. O que sai dali vira
        aprendizado na memória de cada um e melhorias sugeridas para você aprovar.
      </p>

      <section className="evm-secao">
        <div className="evm-secao-topo"><h3>Tema do dia</h3><Etiqueta tom={conv.ativa ? 'ok' : 'neutro'}>{conv.ativa ? 'Roda acontecendo' : 'Sem roda agora'}</Etiqueta></div>
        <div className="evm-chips" role="group" aria-label="Tema do dia">
          {TEMAS.map((t) => (
            <button key={t.valor} type="button" className="evm-chip" aria-pressed={conv.tema === t.valor} disabled={!dono || ocupado !== null}
              onClick={() => { if (conv.tema !== t.valor) void definir({ tema: t.valor }, 'tema', `Tema da convivência: ${t.rotulo}.`); }}>{t.rotulo}</button>
          ))}
        </div>
        <p className="evm-texto">A equipe passa pela convivência durante o dia e entra no clima do tema. A decoração da sala no mapa muda junto.</p>
      </section>

      <section className="evm-secao">
        <div className="evm-secao-topo"><h3>Mensagem no pôster da parede</h3></div>
        <div className={conv.banner ? 'evm-poster' : 'evm-poster mudo'}>{conv.banner || 'Sem mensagem no pôster.'}</div>
        {dono ? (
          <>
            <AreaTexto rotulo="Mensagem no pôster da parede (opcional)" valor={banner} aoMudar={setBanner} rows={2} maxLength={200} />
            <div className="evm-acoes">
              <Botao pequeno variante="primario" disabled={banner.trim() === (conv.banner ?? '')} carregando={ocupado === 'banner'}
                onClick={() => void definir({ banner: banner.trim() }, 'banner', 'Pôster atualizado.')}>Salvar pôster</Botao>
            </div>
          </>
        ) : null}
      </section>

      <section className="evm-secao">
        <div className="evm-secao-topo"><h3>Roda diária</h3><span className="evm-meta">hora do fuso da cena</span></div>
        <div className="evm-fila base">
          <Campo rotulo="Hora da roda diária" type="time" valor={hora} aoMudar={setHora} disabled={!dono} />
          {dono ? (
            <>
              <Botao pequeno disabled={!horaValida || hora === conv.hora} carregando={ocupado === 'hora'}
                onClick={() => void definir({ hora }, 'hora', `Roda diária marcada para ${hora}.`)}>Salvar hora</Botao>
              <Botao pequeno variante="primario" icone={<IconePlay tamanho={14} />} carregando={ocupado === 'rodar'} disabled={!estado.ligado} onClick={() => void rodar()}>Rodar agora</Botao>
            </>
          ) : null}
        </div>
        {!estado.ligado ? <p className="evm-aviso acento">O escritório está desligado. A roda só acontece com o interruptor geral ligado (aba Registro).</p> : null}
        {!estado.motor.online ? <p className="evm-texto">O motor local está offline. A roda entra na fila e a conversa começa quando o motor voltar.</p> : null}
      </section>

      <section className="evm-secao">
        <div className="evm-secao-topo"><h3>Quem está na roda agora</h3><span className="evm-meta">{naRoda.length}</span></div>
        {naRoda.length ? (
          <div className="evm-roda">
            {naRoda.map(({ chave, agente }) => (
              <button key={chave} type="button" onClick={() => acoes.selecionar({ tipo: 'agente', chave })}>
                <Retrato arte={agente?.arte} nome={agente?.nome ?? chave} tamanho={28} />
                <span>{agente?.nome ?? chave}</span>
              </button>
            ))}
          </div>
        ) : (
          <Vazio titulo="Ninguém na roda agora" texto={`A próxima roda diária é às ${conv.hora || 'sem dado'}. Use Rodar agora para juntar os ociosos neste momento.`} />
        )}
      </section>
    </div>
  );
}
