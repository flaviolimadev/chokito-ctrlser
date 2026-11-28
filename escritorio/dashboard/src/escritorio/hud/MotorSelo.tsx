/**
 * Selo do motor local na barra de topo. O motor é quem faz os agentes pensarem (Claude Code na
 * máquina do dono), então quando ele cai o escritório continua de pé mas ninguém responde: o selo
 * precisa deixar isso óbvio e ensinar o comando, senão o dono acha que o sistema travou.
 */
import { useState } from 'react';
import { SO_LEITURA } from '../casa';
import type { MotorStatus } from '../contrato';
import { acoes } from '../loja';
import { Botao, Linha, Modal } from '../ui/kit';
import { FUSO } from '../fuso';

// nesta casa não há motor separado: quem responde é o servidor da cena, e o comando abaixo é o que o liga
const COMANDO = 'npm --prefix C:\\Estudio\\escritorio\\dashboard run dev';

function quando(iso: string | null): string {
  if (!iso) return 'sem dado';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'sem dado';
  return d.toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function MotorSelo({ motor }: { motor: MotorStatus | null }) {
  const [aberto, setAberto] = useState(false);
  const online = !!motor?.online;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(COMANDO);
      acoes.avisar('Comando copiado.');
    } catch {
      acoes.avisar('Não deu para copiar. Selecione o comando e copie à mão.', 'erro');
    }
  }

  return (
    <>
      <button
        type="button"
        className={`evc-motor ${motor ? (online ? 'online' : 'offline') : 'sem'}`}
        onClick={() => setAberto(true)}
        title={online ? 'Motor local online' : 'Motor local offline. Toque para ver como iniciar.'}
        aria-label={motor ? (online ? 'Motor local online' : 'Motor local offline. Ver como iniciar.') : 'Motor local, sem dado'}
      >
        <span className="ponto" aria-hidden="true" />
        <span className="texto">{motor ? (online ? 'Motor online' : 'Motor offline') : 'Motor · sem dado'}</span>
        {/* no celular o texto inteiro não cabe: fica a palavra curta, e a cor do ponto diz o estado */}
        <span className="curto">Motor</span>
      </button>

      {aberto ? (
        <Modal
          kicker="Motor local"
          titulo={online ? 'O motor está online' : 'O motor está offline'}
          aoFechar={() => setAberto(false)}
          acoes={<>
            <Botao variante="primario" onClick={copiar}>Copiar comando</Botao>
            <Botao onClick={() => setAberto(false)}>Fechar</Botao>
          </>}
        >
          {SO_LEITURA ? (
            <p>
              Nesta casa quem faz a equipe trabalhar é o Claude Code, aberto em C:\Estudio. A cena só mostra o que
              ele faz. O selo fica verde enquanto o servidor da cena responde.
            </p>
          ) : (
            <p>
              O motor local é quem faz os agentes pensarem. Ele roda na sua máquina, pega os trabalhos da fila
              e executa cada um com o Claude Code. {online
                ? 'Enquanto ele estiver ligado, a equipe responde e entrega.'
                : 'Com ele desligado o escritório continua aberto, mas as demandas e mensagens ficam esperando na fila.'}
            </p>
          )}
          <div>
            <span className="evk-kicker neutro">{online ? 'Para reiniciar, rode no terminal' : 'Para iniciar, rode no terminal'}</span>
            <pre className="evc-comando">{COMANDO}</pre>
          </div>
          {motor ? (
            <div>
              <Linha rotulo="Último contato" valor={quando(motor.ultimo_contato)} />
              <Linha rotulo="Máquina" valor={motor.host ?? 'sem dado'} />
              {SO_LEITURA ? null : <Linha rotulo="Versão" valor={motor.versao ?? 'sem dado'} />}
              <Linha rotulo="Executando agora" valor={String(motor.executando)} />
              {/* fila e token são do motor do outro produto: aqui não existem */}
              {SO_LEITURA ? null : <Linha rotulo="Esperando na fila" valor={String(motor.pendentes)} />}
              {SO_LEITURA ? null : <Linha rotulo="Token do motor" valor={motor.configurado ? 'criado' : 'ainda não criado (aba Infraestrutura)'} />}
            </div>
          ) : null}
        </Modal>
      ) : null}
    </>
  );
}
