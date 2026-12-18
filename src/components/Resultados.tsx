import type { Respuesta, Resultado } from '../core/buscador';
import { arancel } from './formato';

const ETIQUETA: Record<Resultado['tipo'], string> = {
  partida: 'Partida',
  subpartida: 'Subpartida',
  fraccion: 'Fracción',
};

function destino(r: Resultado): string {
  if (r.tipo === 'fraccion') return `#/fraccion/${r.codigo}${r.nico ? `.${r.nico.codigo}` : ''}`;
  return `#/capitulo/${r.codigo.slice(0, 2)}/${r.codigo}`;
}

export function Resultados({ respuesta, cargando }: { respuesta: Respuesta | null; cargando: boolean }) {
  if (!respuesta) return <p className="muted">{cargando ? 'Preparando la búsqueda…' : ''}</p>;
  if (!respuesta.total) {
    return (
      <div className="vacio">
        <p>
          Nada coincide con <strong>«{respuesta.consulta}»</strong>.
        </p>
        <p className="muted small">
          La Tarifa usa nombres técnicos: prueba con «calzado» en vez de «zapatos», o «máquinas procesamiento datos» para computadoras.
          También puedes escribir un código de 2 a 10 dígitos.
        </p>
      </div>
    );
  }
  return (
    <div className="resultados">
      <ol>
        {respuesta.resultados.map((r) => (
          <li key={r.codigo + (r.nico?.codigo ?? '')}>
            <a href={destino(r)} className={`resultado ${r.tipo}`}>
              <span className="codigo">
                {r.codigo}
                {r.nico && <span className="nico">.{r.nico.codigo}</span>}
              </span>
              <span className="cuerpo">
                <span className="contexto small muted">
                  <span className="tipo">{ETIQUETA[r.tipo]}</span>
                  {r.contexto.length > 0 && <span className="ruta"> · {r.contexto.slice(-2).join(' › ')}</span>}
                </span>
                <span className="texto">{r.texto}</span>
                {r.nico && <span className="small por-nico">NICO {r.nico.codigo}: {r.nico.texto}</span>}
              </span>
              {r.importacion && (
                <span className="tasa" title="Arancel de importación">
                  {arancel(r.importacion)}
                </span>
              )}
            </a>
          </li>
        ))}
      </ol>
      {respuesta.total > respuesta.resultados.length && (
        <p className="muted small">
          Se muestran los primeros {respuesta.resultados.length} de {respuesta.total.toLocaleString('es-MX')}. Agrega otra palabra para
          afinar.
        </p>
      )}
    </div>
  );
}
