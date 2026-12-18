import { useState } from 'react';
import { enlaceArancel } from '../core/arancel';
import { ancestros, esPrograma, leerClave, type FilaFraccion, type IndiceTarifa } from '../core/datos';
import { arancel, esPorcentaje, fechaLarga, nombreUnidad } from './formato';
import { Migas } from './Migas';
import { usarCapitulo } from './usarCapitulo';

/** Las claves de la LIGIE unificada traen el nombre largo del acuerdo; para la ficha basta un título corto. */
const NOMBRES: Record<string, string> = {
  PERM: 'Permiso previo o aviso automático de la Secretaría de Economía',
  AZU: 'Azúcar',
  CE: 'Control de exportaciones',
  CICLO: 'CICOPLAFEST: plaguicidas, fertilizantes y sustancias tóxicas',
  CUL: 'Secretaría de Cultura (exportación)',
  CUP: 'Arancel-cupo',
  CHT: 'Zona libre de Chetumal',
  EMB: 'Embargos',
  FR_I: 'Región y franja fronteriza norte (art. 5, fr. I)',
  FR_II: 'Región y franja fronteriza norte (art. 5, fr. II)',
  IM_SEN: 'IMMEX: mercancías sensibles (Anexo II)',
  IM_PR: 'IMMEX: importación prohibida (Anexo I)',
  NOM: 'Normas Oficiales Mexicanas (Anexo 2.4.1)',
  PS4: 'PROSEC, artículo 4',
  PS5: 'PROSEC, artículo 5',
  SAD: 'Secretaría de Agricultura y Desarrollo Rural',
  SAL: 'Secretaría de Salud',
  SED: 'Secretaría de la Defensa Nacional',
  SEM: 'Secretaría de Medio Ambiente y Recursos Naturales',
  SEN: 'Secretaría de Energía',
  PACIC: 'Paquete contra la inflación y la carestía (PACIC)',
  CC: 'Cuotas compensatorias',
};

function Claves({ titulo, claves, indice, nico }: { titulo: string; claves: string[]; indice: IndiceTarifa; nico?: string }) {
  if (!claves.length) return null;
  return (
    <section className="bloque">
      <h2>{titulo}</h2>
      <ul className="claves">
        {claves.map((c) => {
          const { clave, nicos } = leerClave(c);
          const aplica = !nico || !nicos.length || nicos.includes(nico);
          return (
            <li key={c} className={aplica ? '' : 'no-aplica'}>
              <span className="clave">{clave}</span>
              <div>
                <strong>{NOMBRES[clave] ?? clave}</strong>
                {nicos.length > 0 && <span className="solo-nico small"> · solo NICO {nicos.join(', ')}</span>}
                <p className="small muted">{indice.claves[clave]}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Ficha({ indice, fraccion, nico }: { indice: IndiceTarifa; fraccion: string; nico?: string }) {
  const capitulo = fraccion.slice(0, 2);
  const { capitulo: datos, error } = usarCapitulo(capitulo);
  const [copiado, setCopiado] = useState(false);

  if (error) return <div className="aviso aviso-error">{error}</div>;
  if (!datos) return <p className="muted">Cargando la fracción…</p>;

  const pos = datos.filas.findIndex((f) => f.t === 'f' && f.c === fraccion);
  if (pos < 0) {
    return (
      <div className="aviso">
        La fracción <span className="codigo">{fraccion}</span> no está en la Tarifa vigente. Puede que haya desaparecido o cambiado de
        número; <a href={`#/buscar/${fraccion.slice(0, 7)}`}>busca su subpartida</a>.
      </div>
    );
  }
  const f = datos.filas[pos] as FilaFraccion;
  const arriba = ancestros(datos.filas, pos);
  const nicoElegido = nico ? f.n.find(([n]) => n === nico) : undefined;
  const regulaciones = (f.r ?? []).filter((c) => !esPrograma(c));
  const programas = (f.r ?? []).filter(esPrograma);
  const enlace = `${window.location.origin}${window.location.pathname}#/fraccion/${fraccion}${nicoElegido ? `.${nicoElegido[0]}` : ''}`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      window.prompt('Copia el enlace:', enlace);
    }
  };

  return (
    <article className="ficha">
      <Migas indice={indice} capitulo={capitulo} extra={fraccion} />

      <header className="cabeza">
        <p className="codigo-grande">
          {fraccion}
          {nicoElegido && <span className="nico-grande">.{nicoElegido[0]}</span>}
        </p>
        <h1>{nicoElegido && nicoElegido[1] !== f.d ? nicoElegido[1] : f.d}</h1>
        {nicoElegido && nicoElegido[1] !== f.d && <p className="muted">Fracción: {f.d}</p>}
      </header>

      <ol className="jerarquia small">
        {arriba.map((a, i) => (
          <li key={i} style={{ '--nivel': a.t === 's' || a.t === 'g' ? a.v : 0 } as React.CSSProperties}>
            {'c' in a ? (
              <a className="codigo" href={`#/capitulo/${capitulo}/${a.c}`}>
                {a.c}
              </a>
            ) : (
              <span className="codigo" />
            )}
            <span>{a.d}</span>
          </li>
        ))}
      </ol>

      <div className="cifras">
        <div className="cifra">
          <span className="small muted">Arancel de importación</span>
          <strong className={esPorcentaje(f.i) || f.i === 'Ex.' ? '' : 'largo'}>{arancel(f.i)}</strong>
          <span className="small muted">IGI, tasa general</span>
        </div>
        <div className="cifra">
          <span className="small muted">Arancel de exportación</span>
          <strong>{arancel(f.e)}</strong>
          <span className="small muted">IGE</span>
        </div>
        <div className="cifra">
          <span className="small muted">Unidad de medida</span>
          <strong>{f.u}</strong>
          <span className="small muted">{nombreUnidad(f.u) === f.u ? 'Unidad de la TIGIE' : nombreUnidad(f.u)}</span>
        </div>
      </div>

      <div className="acciones">
        <button type="button" className="boton" onClick={copiar}>
          {copiado ? 'Enlace copiado' : 'Copiar enlace'}
        </button>
        <a className="boton primario" href={enlaceArancel(fraccion, nicoElegido?.[0], nicoElegido?.[1] ?? f.d, f.i)} target="_blank" rel="noopener noreferrer">
          Simular el pedimento en Arancel
        </a>
        <a className="boton" href={`#/capitulo/${capitulo}/${fraccion}`}>
          Ver en el capítulo
        </a>
      </div>

      {f.n.length > 0 && (
        <section className="bloque">
          <h2>Números de identificación comercial (NICO)</h2>
          <ul className="nicos">
            {f.n.map(([n, texto]) => (
              <li key={n} className={n === nicoElegido?.[0] ? 'elegido' : ''}>
                <a href={`#/fraccion/${fraccion}.${n}`} aria-current={n === nicoElegido?.[0] ? 'true' : undefined}>
                  <span className="codigo">{n}</span>
                  <span>{texto}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {f.r === null ? (
        <section className="bloque">
          <h2>Regulaciones y programas</h2>
          <p className="muted">
            Esta fracción se creó después de la LIGIE unificada del {fechaLarga(indice.version.ligie)}, de donde salen las claves de
            regulación; todavía no hay una versión oficial procesable que las incluya. Revisa los acuerdos publicados en el DOF.
          </p>
        </section>
      ) : (
        <>
          <Claves titulo="Regulaciones y restricciones no arancelarias" claves={regulaciones} indice={indice} nico={nicoElegido?.[0]} />
          <Claves titulo="Programas y beneficios arancelarios" claves={programas} indice={indice} nico={nicoElegido?.[0]} />
          {!regulaciones.length && !programas.length && (
            <section className="bloque">
              <h2>Regulaciones y programas</h2>
              <p className="muted">La LIGIE unificada no marca regulaciones ni programas para esta fracción.</p>
            </section>
          )}
        </>
      )}

      <section className="bloque">
        <h2>Preferencias por tratado</h2>
        <p className="muted">
          La Secretaría de Economía no publica las tasas preferenciales de los tratados (T-MEC, TLCUE, CPTPP y demás) en un archivo
          procesable, así que Fracción no las muestra para no darlas a medias. Se consultan en el anexo de desgravación de cada tratado,
          publicado en el DOF, junto con la regla de origen que pide cada uno.
        </p>
      </section>

      <p className="nota small muted">
        Arancel y unidad: archivo de fracciones del SNICE del {fechaLarga(indice.version.fracciones)}. Claves de regulación y programas:
        LIGIE unificada del {fechaLarga(indice.version.ligie)} (documento referencial); confirma en el acuerdo correspondiente antes de
        operar.
      </p>
    </article>
  );
}
