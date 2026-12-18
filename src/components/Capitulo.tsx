import { useEffect } from 'react';
import type { IndiceTarifa } from '../core/datos';
import { arancel } from './formato';
import { Migas } from './Migas';
import { usarCapitulo } from './usarCapitulo';

export function Capitulo({ indice, codigo, ancla }: { indice: IndiceTarifa; codigo: string; ancla?: string }) {
  const { capitulo, error } = usarCapitulo(codigo);
  const resumen = indice.capitulos.find((c) => c.c === codigo);
  const pos = indice.capitulos.findIndex((c) => c.c === codigo);
  const anterior = indice.capitulos[pos - 1];
  const siguiente = indice.capitulos[pos + 1];

  // Al llegar desde una búsqueda de partida o subpartida, se baja hasta ese renglón.
  useEffect(() => {
    if (!capitulo || !ancla) return;
    const el = document.getElementById(`r-${ancla}`);
    el?.scrollIntoView({ block: 'center' });
    el?.classList.add('destacado');
  }, [capitulo, ancla]);

  if (!resumen) return <div className="aviso">No existe el capítulo {codigo} en la Tarifa vigente.</div>;

  return (
    <article className="capitulo">
      <Migas indice={indice} capitulo={codigo} />
      <header className="cabeza">
        <p className="codigo-grande">Capítulo {codigo}</p>
        <h1>{resumen.t}</h1>
        <p className="muted small">{resumen.f.toLocaleString('es-MX')} fracciones arancelarias</p>
      </header>

      {error && <div className="aviso aviso-error">{error}</div>}
      {!capitulo && !error && <p className="muted">Cargando el capítulo…</p>}

      {capitulo && (
        <div className="esquema" role="list">
          <div className="esquema-cabeza small muted" aria-hidden="true">
            <span>Código</span>
            <span>Descripción</span>
            <span>Unidad</span>
            <span>Imp.</span>
            <span>Exp.</span>
          </div>
          {capitulo.filas.map((f, i) => {
            if (f.t === 'f') {
              return (
                <a key={f.c} id={`r-${f.c}`} role="listitem" className="renglon fraccion" href={`#/fraccion/${f.c}`}>
                  <span className="codigo">{f.c}</span>
                  <span className="desc">{f.d}</span>
                  <span className="dato" data-etiqueta="Unidad">{f.u}</span>
                  <span className="dato" data-etiqueta="Imp.">{arancel(f.i)}</span>
                  <span className="dato" data-etiqueta="Exp.">{arancel(f.e)}</span>
                </a>
              );
            }
            if (f.t === 'p') {
              return (
                <div key={`p${f.c}`} id={`r-${f.c}`} role="listitem" className="renglon partida">
                  <span className="codigo">{f.c}</span>
                  <span className="desc">{f.d}</span>
                </div>
              );
            }
            const sangria = { '--nivel': f.v } as React.CSSProperties;
            return (
              <div
                key={f.t === 's' ? `s${f.c}` : `g${i}`}
                id={f.t === 's' ? `r-${f.c}` : undefined}
                role="listitem"
                className={`renglon ${f.t === 's' ? 'subpartida' : 'grupo'}`}
                style={sangria}
              >
                <span className="codigo">{f.t === 's' ? f.c : ''}</span>
                <span className="desc">
                  <span className="guiones" aria-hidden="true">
                    {'–'.repeat(f.v)}
                  </span>{' '}
                  {f.d}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <nav className="vecinos">
        {anterior ? (
          <a href={`#/capitulo/${anterior.c}`}>
            <span className="small muted">Capítulo anterior</span>
            <span>
              {anterior.c} · {anterior.t}
            </span>
          </a>
        ) : (
          <span />
        )}
        {siguiente && (
          <a href={`#/capitulo/${siguiente.c}`} className="derecha">
            <span className="small muted">Capítulo siguiente</span>
            <span>
              {siguiente.c} · {siguiente.t}
            </span>
          </a>
        )}
      </nav>
    </article>
  );
}
