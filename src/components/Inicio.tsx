import type { IndiceTarifa } from '../core/datos';
import { tipoOracion } from './formato';

export function Inicio({ indice }: { indice: IndiceTarifa }) {
  const capitulos = new Map(indice.capitulos.map((c) => [c.c, c]));
  const total = indice.capitulos.reduce((a, c) => a + c.f, 0);
  return (
    <div className="inicio">
      <section className="presentacion">
        <h1>La Tarifa de importación y exportación de México, para consultar en un momento</h1>
        <p className="muted">
          {total.toLocaleString('es-MX')} fracciones arancelarias en {indice.capitulos.length} capítulos, con su NICO, unidad de medida,
          arancel de importación y de exportación, y las regulaciones y programas que les aplican. Busca arriba o recorre la Tarifa por
          sección.
        </p>
      </section>
      <div className="secciones">
        {indice.secciones.map((s) => (
          <section key={s.n} className="seccion" aria-labelledby={`sec-${s.n}`}>
            <h2 id={`sec-${s.n}`}>
              <span className="romano">Sección {s.n}</span>
              {tipoOracion(s.t)}
            </h2>
            <ul>
              {s.c
                .map((c) => capitulos.get(c))
                .filter((c) => c !== undefined)
                .map((c) => (
                  <li key={c.c}>
                    <a href={`#/capitulo/${c.c}`}>
                      <span className="codigo">{c.c}</span>
                      <span className="titulo">{c.t}</span>
                      <span className="cuenta muted small">{c.f}</span>
                    </a>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
