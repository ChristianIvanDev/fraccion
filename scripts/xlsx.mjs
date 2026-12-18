// Lector mínimo de .xlsx: un .xlsx es un zip con XML adentro. Solo se necesitan las cadenas
// compartidas y los valores de cada celda, así que no hace falta una biblioteca de hojas de cálculo.

import { unzipSync, strFromU8 } from 'fflate';

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function desescapar(texto) {
  return texto.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (_, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTIDADES[e.toLowerCase()];
  });
}

/** Texto de un <si> o <is>, uniendo los fragmentos con formato (<r><t>…</t></r>). */
function textoDe(xml) {
  let texto = '';
  for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)) texto += m[1] ?? '';
  return desescapar(texto);
}

/** "AB12" → 27 (columna base 0). */
export function columna(ref) {
  const letras = ref.match(/^[A-Z]+/)[0];
  let n = 0;
  for (const c of letras) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

/** Devuelve [{ nombre, filas: (string|null)[][] }] con todas las hojas del libro. */
export function leerLibro(bytes) {
  const zip = unzipSync(bytes);
  const leer = (ruta) => (zip[ruta] ? strFromU8(zip[ruta]) : '');

  const compartidas = [...leer('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]));

  const libro = leer('xl/workbook.xml');
  const rels = leer('xl/_rels/workbook.xml.rels');
  const destino = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [m[0].match(/Id="([^"]+)"/)[1], m[0].match(/Target="([^"]+)"/)[1]]));

  return [...libro.matchAll(/<sheet\b[^>]*>/g)].map((m) => {
    const nombre = desescapar(m[0].match(/name="([^"]*)"/)[1]);
    const id = m[0].match(/r:id="([^"]+)"/)[1];
    const ruta = 'xl/' + destino.get(id).replace(/^\/?xl\//, '');
    const xml = leer(ruta);
    const filas = [];
    for (const f of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const fila = [];
      for (const c of (f[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1];
        const cuerpo = c[2] ?? '';
        const ref = attrs.match(/r="([A-Z]+)\d+"/);
        const col = ref ? columna(ref[1]) : fila.length;
        const tipo = attrs.match(/t="([^"]+)"/)?.[1];
        let valor = null;
        if (tipo === 'inlineStr') valor = textoDe(cuerpo);
        else {
          const v = cuerpo.match(/<v>([\s\S]*?)<\/v>/)?.[1];
          if (v !== undefined) valor = tipo === 's' ? compartidas[Number(v)] : desescapar(v);
        }
        fila[col] = valor;
      }
      filas.push(Array.from(fila, (x) => x ?? null));
    }
    return { nombre, filas };
  });
}
