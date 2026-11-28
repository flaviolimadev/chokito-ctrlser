/**
 * O que flutua sobre o mapa: a legenda de uso, os dois últimos eventos e os avisos rápidos da loja.
 * Fica tudo com pointer-events desligado (menos os avisos), para nunca roubar o arraste da cena.
 */
import { acoes, useAvisos, useEventos } from '../loja';
import { IconeFechar } from '../ui/icones';
import { FUSO } from '../fuso';

function hora(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
}

export default function Avisos({ zoom }: { zoom?: number | null }) {
  const eventos = useEventos();
  const avisos = useAvisos();
  const ultimos = eventos.slice(0, 2);

  return (
    <>
      <p className="evc-legenda">
        arraste para mover · role ou pince para zoom{zoom ? ` · ${Math.round(zoom * 100)}%` : ''}
      </p>

      {ultimos.length ? (
        <ul className="evc-hud" aria-label="Últimos eventos">
          {ultimos.map((e) => (
            <li key={e.id}>
              <span className="quando">{hora(e.criado_em)}</span>
              <span className="oque">{e.texto}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="evc-avisos" role="status" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`evc-aviso ${a.tipo}`}>
            <span>{a.texto}</span>
            <button type="button" aria-label="Dispensar aviso" onClick={() => acoes.dispensarAviso(a.id)}>
              <IconeFechar tamanho={14} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
