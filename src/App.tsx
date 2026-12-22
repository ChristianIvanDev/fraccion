import { useEffect, useRef, useState } from 'react';
import { Capitulo } from './components/Capitulo';
import { Ficha } from './components/Ficha';
import { Inicio } from './components/Inicio';
import { Resultados } from './components/Resultados';
import { cargarIndice, type IndiceTarifa } from './core/datos';
import { escribirRuta, leerRuta, type Ruta } from './core/ruta';
import { usarBuscador } from './core/usarBuscador';
import { fechaLarga } from './components/formato';
import { Aviso, abrirDescargo } from './components/Aviso';

/**
 * Dentro de una suite con datos de clientes (servida en /m/…), lo que se busca no se escribe en la
 * dirección, para que no quede en el historial: va en el estado de la entrada, y «atrás» lo recupera.
 */
const EN_SUITE = import.meta.env.BASE_URL.startsWith('/m/');

function rutaActual(): Ruta {
  const consulta: unknown = EN_SUITE ? history.state?.consulta : undefined;
  return typeof consulta === 'string' ? { vista: 'buscar', consulta } : leerRuta(window.location.hash);
}

function usarRuta(): [Ruta, (r: Ruta, reemplazar?: boolean) => void] {
  const [ruta, setRuta] = useState(rutaActual);
  useEffect(() => {
    const alCambiar = () => setRuta(rutaActual());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);
  const ir = (r: Ruta, reemplazar = false) => {
    const oculta = EN_SUITE && r.vista === 'buscar';
    const hash = oculta ? '#/buscar' : escribirRuta(r);
    if (!oculta && hash === window.location.hash) return;
    const estado = oculta ? { consulta: r.consulta } : null;
    if (reemplazar) history.replaceState(estado, '', hash);
    else history.pushState(estado, '', hash);
    setRuta(r);
  };
  return [ruta, ir];
}

export function App() {
  const [ruta, ir] = usarRuta();
  const [indice, setIndice] = useState<IndiceTarifa | null>(null);
  const [falla, setFalla] = useState('');
  const buscador = usarBuscador();
  const [consulta, setConsulta] = useState(ruta.vista === 'buscar' ? ruta.consulta : '');
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    cargarIndice().then(setIndice, (e: Error) => setFalla(e.message));
  }, []);

  // La búsqueda sigue a la ruta: abrir un enlace #/buscar/… busca lo mismo.
  useEffect(() => {
    if (ruta.vista === 'buscar') {
      setConsulta((c) => (c.trim() === ruta.consulta.trim() ? c : ruta.consulta));
      buscador.buscar(ruta.consulta);
    } else setConsulta('');
  }, [ruta, buscador.buscar]);

  // Cada página nueva empieza arriba, salvo que se abra un renglón concreto del capítulo.
  useEffect(() => {
    if (ruta.vista !== 'buscar' && !(ruta.vista === 'capitulo' && ruta.ancla)) window.scrollTo(0, 0);
  }, [ruta]);

  // «/» lleva al buscador desde cualquier parte, como en muchos sitios de consulta.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const enCampo = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (e.key === '/' && !enCampo) {
        e.preventDefault();
        campo.current?.focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const escribir = (texto: string) => {
    setConsulta(texto);
    if (texto.trim()) ir({ vista: 'buscar', consulta: texto }, ruta.vista === 'buscar');
    else if (ruta.vista === 'buscar') ir({ vista: 'inicio' }, true);
  };

  const primero = buscador.respuesta?.resultados[0];
  const abrirPrimero = () => {
    if (ruta.vista !== 'buscar' || !primero) return;
    if (primero.tipo === 'fraccion') ir({ vista: 'fraccion', fraccion: primero.codigo, ...(primero.nico ? { nico: primero.nico.codigo } : {}) });
    else ir({ vista: 'capitulo', capitulo: primero.codigo.slice(0, 2), ancla: primero.codigo });
  };

  const estadoBusqueda =
    buscador.estado === 'cargando'
      ? 'Preparando el índice de búsqueda…'
      : buscador.estado === 'error'
        ? buscador.error
        : ruta.vista === 'buscar' && buscador.respuesta
          ? `${buscador.respuesta.total.toLocaleString('es-MX')} ${buscador.respuesta.total === 1 ? 'resultado' : 'resultados'}`
          : '';

  return (
    <div className="shell">
      <header className="topbar">
        <a className="brand" href="#/">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="26" height="26" />
          <span>Fracción</span>
        </a>
        <span className="muted small tagline">Buscador de la Tarifa de la LIGIE</span>
        {indice && (
          <span className="edicion small" title="Fecha del archivo de fracciones arancelarias publicado por la Secretaría de Economía en el SNICE">
            TIGIE al {fechaLarga(indice.version.fracciones)}
          </span>
        )}
      </header>

      <form
        className="buscador"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          abrirPrimero();
        }}
      >
        <label htmlFor="consulta" className="visually-hidden">
          Buscar en la TIGIE por texto o por código
        </label>
        <svg className="lupa" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
        <input
          id="consulta"
          ref={campo}
          type="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Busca por texto o código: café tostado, tornillos, 8471.30…"
          value={consulta}
          onFocus={buscador.encender}
          onChange={(e) => escribir(e.target.value)}
        />
        <kbd className="atajo" aria-hidden="true">
          /
        </kbd>
      </form>
      <p className="estado-busqueda small muted" aria-live="polite">
        {estadoBusqueda}
      </p>

      <main className="principal">
        {falla ? (
          <div className="aviso aviso-error">No se pudieron cargar los datos de la Tarifa: {falla}</div>
        ) : !indice ? (
          <p className="muted">Cargando la Tarifa…</p>
        ) : ruta.vista === 'buscar' ? (
          <Resultados respuesta={buscador.respuesta} cargando={buscador.estado !== 'listo'} />
        ) : ruta.vista === 'capitulo' ? (
          <Capitulo indice={indice} codigo={ruta.capitulo} ancla={ruta.ancla} />
        ) : ruta.vista === 'fraccion' ? (
          <Ficha indice={indice} fraccion={ruta.fraccion} nico={ruta.nico} />
        ) : (
          <Inicio indice={indice} />
        )}
      </main>

      <footer className="pie small muted">
        <p>
          Datos de la Secretaría de Economía publicados en el{' '}
          <a href="https://www.snice.gob.mx/cs/avi/snice/ligie.info22.html" target="_blank" rel="noopener noreferrer">
            SNICE
          </a>
          {indice && (
            <>
              : fracciones arancelarias, NICO, unidades y aranceles del{' '}
              <a href={indice.fuentes.fracciones} rel="noopener noreferrer">
                archivo del {fechaLarga(indice.version.fracciones)}
              </a>
              ; estructura, regulaciones y programas de la{' '}
              <a href={indice.fuentes.ligie} rel="noopener noreferrer">
                LIGIE unificada del {fechaLarga(indice.version.ligie)}
              </a>{' '}
              (documento referencial).
            </>
          )}
        </p>
        <p>
          Consulta informativa: lo que obliga es lo publicado en el Diario Oficial de la Federación. Fracción no guarda nada de lo que
          buscas: todo corre en tu navegador. Los datos pueden tener errores o estar desactualizados:{' '}
          <button type="button" className="enlace-descargo" onClick={abrirDescargo}>
            descargo de responsabilidad
          </button>
          .{' '}
          <a href="https://github.com/ChristianIvanDev/fraccion" target="_blank" rel="noopener noreferrer">
            Código
          </a>{' '}
          con licencia MIT.
        </p>
        <details className="privacidad">
          <summary>Aviso de privacidad</summary>
          <p>
            Fracción no recaba datos personales: no tiene cuentas, formularios, cookies ni analítica, y no guarda lo que buscas; solo recuerda, en tu propio navegador, la fecha en que aceptaste el descargo de responsabilidad. Las
            búsquedas se resuelven en tu propio navegador con los datos que el sitio descarga de su mismo servidor ({EN_SUITE ? 'el alojamiento del sitio' : 'GitHub Pages'}, que
            registra las visitas como cualquier servidor web). Como no hay datos tuyos, no hay nada que consultar, corregir o borrar para
            ejercer los derechos ARCO. El botón de Arancel solo abre ese simulador con la fracción en el enlace.
          </p>
        </details>
      </footer>
      <Aviso
        clave="fraccion:descargo:v1"
        nombre="Fracción"
        fuenteOficial="el Diario Oficial de la Federación, el SNICE, tu agente aduanal o la autoridad aduanera"
        especificos={[
          <><strong>Los datos vienen de archivos públicos de la Secretaría de Economía</strong> y pueden no reflejar el último decreto, un acuerdo nuevo ni una regulación que cambió.</>,
          <><strong>Fracción no clasifica mercancías.</strong> Encontrar una fracción por su descripción no significa que sea la correcta para tu producto; la clasificación arancelaria es responsabilidad de quien importa o exporta.</>,
        ]}
      />
    </div>
  );
}
