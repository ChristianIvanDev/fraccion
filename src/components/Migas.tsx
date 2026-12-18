import type { IndiceTarifa } from '../core/datos';
import { tipoOracion } from './formato';

/** Inicio › Sección › Capítulo, con enlaces. */
export function Migas({ indice, capitulo, extra }: { indice: IndiceTarifa; capitulo: string; extra?: string }) {
  const cap = indice.capitulos.find((c) => c.c === capitulo);
  const sec = indice.secciones.find((s) => s.n === cap?.s);
  return (
    <nav className="migas small" aria-label="Ubicación en la Tarifa">
      <a href="#/">Inicio</a>
      {sec && (
        <span title={tipoOracion(sec.t)}>
          Sección {sec.n}
        </span>
      )}
      {cap && <a href={`#/capitulo/${cap.c}`}>Capítulo {cap.c}</a>}
      {extra && <span aria-current="page">{extra}</span>}
    </nav>
  );
}
