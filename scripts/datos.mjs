// Convierte la TIGIE oficial a los archivos que usa el sitio (public/datos/).
//
// Fuentes, ambas de la Secretaría de Economía en el SNICE (https://www.snice.gob.mx):
//  1. «Fracciones arancelarias» en Excel: fracciones vigentes con su descripción, unidad de medida,
//     arancel de importación y de exportación, y una segunda hoja con los NICO. Es la fuente principal.
//  2. «LIGIE unificada» en PDF (documento referencial): de ahí salen las secciones, capítulos,
//     partidas y subpartidas con su texto, y la columna REG/PROG con las claves de regulaciones,
//     restricciones no arancelarias y programas de cada fracción.
//
// Uso:
//   npm run datos                  # descarga las fuentes a .fuentes/ (si no están) y genera public/datos/
//   PDFTOTEXT=/ruta/pdftotext npm run datos
//
// Necesita pdftotext (Poppler; viene con Git para Windows y en casi cualquier Linux).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { leerLibro } from './xlsx.mjs';
import { analizarLigie } from './ligie.mjs';

const BASE_SNICE = 'https://www.snice.gob.mx/~oracle/SNICE_DOCS/';
export const FUENTES = {
  fracciones: { archivo: 'FRACCIONESARANCELARIAS-LIGIE_20261014-20261014.xlsx', fecha: '2026-10-14' },
  ligie: { archivo: 'LIGIE-UNIFICADA-LIGIE_20250728-20250728.pdf', fecha: '2025-07-28' },
};

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const CACHE = RAIZ + '.fuentes/';
const SALIDA = RAIZ + 'public/datos/';

async function descargar(nombre) {
  const ruta = CACHE + nombre;
  if (existsSync(ruta)) return ruta;
  mkdirSync(CACHE, { recursive: true });
  console.log(`Descargando ${nombre}…`);
  const r = await fetch(BASE_SNICE + nombre);
  if (!r.ok) throw new Error(`El SNICE respondió ${r.status} para ${nombre}`);
  writeFileSync(ruta, Buffer.from(await r.arrayBuffer()));
  return ruta;
}

const limpiar = (t) => (t ?? '').replace(/\s+/g, ' ').trim();
const UNIDADES = { M2: 'M²', M3: 'M³' };

/** Fracciones y NICO del Excel oficial. */
function leerFracciones(ruta) {
  const [hojaFa, hojaNico] = leerLibro(readFileSync(ruta));
  const fracciones = new Map();
  for (const fila of hojaFa.filas) {
    const codigo = limpiar(fila[2]);
    if (!/^\d{4}\.\d\d\.\d\d$/.test(codigo)) continue;
    const unidad = limpiar(fila[4]);
    fracciones.set(codigo, {
      d: limpiar(fila[3]),
      u: UNIDADES[unidad] ?? unidad,
      i: limpiar(fila[5]),
      e: limpiar(fila[6]),
      n: [],
    });
  }
  for (const fila of hojaNico.filas) {
    const codigo = limpiar(fila[3]);
    const nico = limpiar(fila[4]);
    if (!/^\d{4}\.\d\d\.\d\d$/.test(codigo) || !/^\d\d$/.test(nico)) continue;
    const f = fracciones.get(codigo);
    if (f) f.n.push([nico, limpiar(fila[5])]);
  }
  return fracciones;
}

async function main() {
  const rutaFa = await descargar(FUENTES.fracciones.archivo);
  const rutaPdf = await descargar(FUENTES.ligie.archivo);
  const rutaTxt = CACHE + 'ligie.txt';
  if (!existsSync(rutaTxt)) {
    execFileSync(process.env.PDFTOTEXT ?? 'pdftotext', ['-enc', 'UTF-8', '-raw', rutaPdf, rutaTxt]);
  }

  const fracciones = leerFracciones(rutaFa);
  const ligie = analizarLigie(readFileSync(rutaTxt, 'utf8'));

  rmSync(SALIDA, { recursive: true, force: true });
  mkdirSync(SALIDA + 'capitulos', { recursive: true });

  // Índice de búsqueda: cada nodo es [código, texto, padre]. El padre es la posición de otro nodo
  // (o -1), así el contexto de «Los demás.» se arma subiendo por el árbol sin repetir texto.
  const nodos = [];
  const capitulos = [];
  let sinRegulaciones = 0;
  const usadas = new Set();

  for (const cap of ligie.capitulos) {
    const filas = [];
    const pila = []; // [nivel, posición en nodos]
    const enPdf = new Set();
    let ultimaPartida = -1;

    const padreDe = (nivel) => {
      while (pila.length && pila[pila.length - 1][0] >= nivel) pila.pop();
      return pila.length ? pila[pila.length - 1][1] : ultimaPartida;
    };

    for (const it of cap.items) {
      if (it.tipo === 'p') {
        pila.length = 0;
        ultimaPartida = nodos.push([it.codigo, it.texto, -1]) - 1;
        filas.push({ t: 'p', c: it.codigo, d: it.texto });
      } else if (it.tipo === 's' || it.tipo === 'g') {
        const nivel = it.nivel || 1;
        const padre = padreDe(nivel);
        const pos = nodos.push([it.codigo ?? '', it.texto, padre]) - 1;
        pila.push([nivel, pos]);
        filas.push({ t: it.tipo, ...(it.codigo ? { c: it.codigo } : {}), v: nivel, d: it.texto });
      } else if (it.tipo === 'f') {
        const f = fracciones.get(it.codigo);
        if (!f) continue; // fracción del PDF que ya no está vigente
        enPdf.add(it.codigo);
        const padre = padreDe(99);
        const pos = nodos.push([it.codigo, f.d, padre, f.i]) - 1;
        for (const [nico, texto] of f.n) if (nico !== '00') nodos.push([`${it.codigo}.${nico}`, texto, pos]);
        it.regs.forEach((r) => usadas.add(r.split(':')[0]));
        filas.push({ t: 'f', c: it.codigo, d: f.d, u: f.u, i: f.i, e: f.e, r: it.regs, n: f.n });
      }
    }

    // Fracciones vigentes que el PDF de 2025 todavía no traía: van en orden dentro de su
    // subpartida (o al final de su partida), sin claves de regulación (no hay fuente para ellas).
    for (const [codigo, f] of fracciones) {
      if (codigo.slice(0, 2) !== cap.codigo || enPdf.has(codigo)) continue;
      sinRegulaciones++;
      const sub = codigo.slice(0, 7);
      const partida = `${codigo.slice(0, 2)}.${codigo.slice(2, 4)}`;
      const dentro = (x) => (x.c ?? '').startsWith(sub) || (x.c ?? '').replace('.', '') === partida.replace('.', '');
      let lugar = -1;
      filas.forEach((x, k) => {
        if (dentro(x) && (x.t !== 'f' || x.c < codigo)) lugar = k;
      });
      if (lugar < 0) lugar = filas.findLastIndex((x) => x.t === 'p' && x.c <= partida);
      const padreNodo = nodos.findLastIndex((n) => n[0] === sub) >= 0 ? nodos.findLastIndex((n) => n[0] === sub) : nodos.findIndex((n) => n[0] === partida);
      const pos = nodos.push([codigo, f.d, padreNodo, f.i]) - 1;
      for (const [nico, texto] of f.n) if (nico !== '00') nodos.push([`${codigo}.${nico}`, texto, pos]);
      filas.splice(lugar + 1, 0, { t: 'f', c: codigo, d: f.d, u: f.u, i: f.i, e: f.e, r: null, n: f.n, nueva: 1 });
    }

    const total = filas.filter((x) => x.t === 'f').length;
    if (!total) continue;
    writeFileSync(`${SALIDA}capitulos/${cap.codigo}.json`, JSON.stringify({ c: cap.codigo, t: cap.titulo, filas }));
    capitulos.push({ c: cap.codigo, t: cap.titulo, s: cap.seccion, f: total });
  }

  const faltan = [...fracciones.keys()].filter((c) => !capitulos.some((k) => k.c === c.slice(0, 2)));
  if (faltan.length) throw new Error(`Fracciones sin capítulo en el PDF: ${faltan.slice(0, 5).join(', ')}`);

  const claves = Object.fromEntries(Object.entries(ligie.claves).filter(([k]) => usadas.has(k)));
  const desconocidas = [...usadas].filter((k) => !ligie.claves[k]);
  if (desconocidas.length) throw new Error(`Claves de REG/PROG sin descripción: ${desconocidas.join(', ')}`);

  const indice = {
    version: { fracciones: FUENTES.fracciones.fecha, ligie: FUENTES.ligie.fecha },
    fuentes: {
      fracciones: BASE_SNICE + FUENTES.fracciones.archivo,
      ligie: BASE_SNICE + FUENTES.ligie.archivo,
    },
    secciones: ligie.secciones.filter((s) => capitulos.some((c) => c.s === s.n)),
    capitulos,
    claves,
  };
  writeFileSync(SALIDA + 'indice.json', JSON.stringify(indice));
  writeFileSync(SALIDA + 'busqueda.json', JSON.stringify(nodos));

  const totalF = capitulos.reduce((a, c) => a + c.f, 0);
  console.log(`${indice.secciones.length} secciones, ${capitulos.length} capítulos, ${totalF} fracciones (${sinRegulaciones} sin claves REG/PROG), ${nodos.length} nodos de búsqueda.`);
  if (totalF !== fracciones.size) throw new Error(`Se escribieron ${totalF} fracciones de ${fracciones.size}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
