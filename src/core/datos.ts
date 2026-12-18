/** Forma de los archivos de public/datos/ que genera scripts/datos.mjs. */

export interface Seccion {
  n: string;
  t: string;
  c: string[];
}

export interface CapituloResumen {
  c: string;
  t: string;
  s: string;
  /** Número de fracciones. */
  f: number;
}

export interface IndiceTarifa {
  version: { fracciones: string; ligie: string };
  fuentes: { fracciones: string; ligie: string };
  secciones: Seccion[];
  capitulos: CapituloResumen[];
  /** Clave REG/PROG → descripción oficial. */
  claves: Record<string, string>;
}

export type Fila =
  | { t: 'p'; c: string; d: string }
  | { t: 's'; c: string; v: number; d: string }
  | { t: 'g'; v: number; d: string }
  | {
      t: 'f';
      c: string;
      d: string;
      /** Unidad de medida de la TIGIE. */
      u: string;
      /** Arancel de importación y de exportación, tal como lo publica el SNICE. */
      i: string;
      e: string;
      /** Claves REG/PROG («SAD», o «NOM:01,02» si solo aplica a esos NICO); null si no hay dato. */
      r: string[] | null;
      n: [string, string][];
      nueva?: 1;
    };

export type FilaFraccion = Extract<Fila, { t: 'f' }>;

export interface Capitulo {
  c: string;
  t: string;
  filas: Fila[];
}

const base = import.meta.env.BASE_URL;
export const URL_BUSQUEDA = `${base}datos/busqueda.json`;

let indice: Promise<IndiceTarifa> | null = null;
const capitulos = new Map<string, Promise<Capitulo>>();

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo cargar ${url} (${r.status}).`);
  return (await r.json()) as T;
}

export function cargarIndice(): Promise<IndiceTarifa> {
  indice ??= json<IndiceTarifa>(`${base}datos/indice.json`).catch((e) => {
    indice = null;
    throw e;
  });
  return indice;
}

/** Cada capítulo es un archivo aparte: solo se descarga el que se abre. */
export function cargarCapitulo(codigo: string): Promise<Capitulo> {
  let p = capitulos.get(codigo);
  if (!p) {
    p = json<Capitulo>(`${base}datos/capitulos/${codigo}.json`).catch((e) => {
      capitulos.delete(codigo);
      throw e;
    });
    capitulos.set(codigo, p);
  }
  return p;
}

/** Las claves que no son restricciones sino programas o beneficios (cupos, PROSEC, IMMEX, franja…). */
const PROGRAMAS = new Set(['CUP', 'CHT', 'FR_I', 'FR_II', 'IM_SEN', 'IM_PR', 'PS4', 'PS5', 'PACIC']);
export const esPrograma = (clave: string) => PROGRAMAS.has(clave.split(':')[0]);

/** «NOM:01,02» → { clave: 'NOM', nicos: ['01', '02'] } */
export function leerClave(clave: string): { clave: string; nicos: string[] } {
  const [k, n] = clave.split(':');
  return { clave: k, nicos: n ? n.split(',') : [] };
}

/** La cadena de niveles de arriba de una fracción: partida, grupos con guiones y subpartida. */
export function ancestros(filas: Fila[], indice: number): Fila[] {
  const cadena: Fila[] = [];
  let nivel = Infinity;
  for (let i = indice - 1; i >= 0; i--) {
    const f = filas[i];
    if (f.t === 'f') continue;
    if (f.t === 'p') {
      cadena.unshift(f);
      break;
    }
    if (f.v < nivel) {
      cadena.unshift(f);
      nivel = f.v;
    }
  }
  return cadena;
}
