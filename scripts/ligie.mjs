// Lee el texto de la LIGIE unificada (pdftotext -raw) y saca la estructura de la Tarifa:
// secciones y capítulos con su título, y por capítulo las partidas, subpartidas, grupos con
// guiones y las claves REG/PROG de cada fracción.

const ENCABEZADOS = [
  /^Dirección General de Facilitación$/,
  /^Comercial y de Comercio Exterior$/,
  /^Calle Pachuca/,
  /^CÓDIGO$/,
  /^NICO\/$/,
  /^SUBP$/,
  /^DESCRIPCIÓN UMT$/,
  /^CUOTA \(ARANCEL\)$/,
  /^REG\/ ?PROG$/,
  /^REG\/$/,
  /^PROG$/,
  /^IMPUESTO$/,
  /^DE (IMP|EXP)\.$/,
];
const esEncabezado = (l) => ENCABEZADOS.some((r) => r.test(l));
const sinPuntos = (l) => l.replace(/(\s*\.(\s?\.)+)?\s*\d+\s*$/, '').replace(/\s*\.{2,}$/, '').trim();
const ROMANOS = /^Secci[óÓ]n ([IVXL]+)\.?$/i;

/** Títulos de secciones y capítulos desde el índice del documento. */
function leerContenido(lineas) {
  const secciones = [];
  const capitulos = new Map();
  let i = lineas.findIndex((l) => /^TARIFA \.{4,}/.test(l));
  let actual = null;
  let seccion = null;
  for (i++; i < lineas.length; i++) {
    const l = lineas[i];
    if (/^Anexo/.test(l) || /^Artículo 2o/.test(l)) break;
    if (esEncabezado(l)) continue;
    if (!/\.{2,}/.test(l) && !actual) continue;
    const limpia = sinPuntos(l);
    const s = limpia.match(ROMANOS);
    const c = limpia.match(/^Capítulo (\d\d)\.?(?: (.*))?$/);
    if (s) {
      seccion = { n: s[1], t: '', capitulos: [] };
      secciones.push(seccion);
      actual = seccion;
    } else if (c) {
      const cap = { codigo: c[1], titulo: c[2] ?? '', seccion: seccion?.n };
      capitulos.set(c[1], cap);
      seccion?.capitulos.push(c[1]);
      actual = cap;
    } else if (actual && limpia) {
      const prop = 'titulo' in actual ? 'titulo' : 't';
      actual[prop] = (actual[prop] + ' ' + limpia).trim();
      if (/\s\d+\s*$/.test(l)) actual = null;
    }
  }
  return { secciones, capitulos };
}

/** Leyenda de claves REG/PROG («SAD; ACUERDO que…»). */
function leerClaves(lineas) {
  const claves = {};
  const inicio = lineas.findIndex((l) => /^Índice de abreviaturas$/.test(l));
  let clave = null;
  for (let i = inicio + 1; i < lineas.length; i++) {
    const l = lineas[i];
    if (/LEY DE LOS IMPUESTOS GENERALES/.test(l)) break;
    if (esEncabezado(l)) continue;
    const m = l.match(/^([A-Z][A-Z0-9_]*); (.*)$/);
    if (m) {
      clave = m[1];
      claves[clave] = m[2].trim();
    } else if (clave) claves[clave] += ' ' + l.trim();
  }
  for (const k of ['SUBP', 'UMT', 'IMP', 'EXP', 'REG', 'PROG']) delete claves[k];
  claves.NOM = claves.NOM?.replace('Cumolimiento', 'Cumplimiento');
  return claves;
}

const RE_PARTIDA = /^(\d\d)\.(\d\d)(?: (.*))?$/;
const RE_SUB = /^(\d{4}\.\d\d)(?: (-*) ?(.*))?$/;
const RE_FRACCION = /^(\d{4}\.\d\d\.\d\d)(?: (\d\d))?(?: (.*))?$/;
const RE_GRUPO = /^(-+)(?: (.*))?$/;
const RE_NICO = /^\d\d [A-ZÁÉÍÓÚÑ"“(]/;
const RE_SOLO_CLAVES = /^[A-Z][A-Z0-9_; ]*;?$|^[A-Z0-9_]{1,6}$/;
const TASA = String.raw`(?:\d+(?:\.\d+)?|Ex\.|Prohibida|AMX \([^)]*\)|AE \([^)]*\))`;
const RE_CIERRE = new RegExp(String.raw`(?:^| )(\S+) (${TASA}) (${TASA})(?: (.*))?$`);

export function analizarLigie(texto) {
  const lineas = texto.split(/\r?\n/).map((l) => l.replace(/\f/g, '').trim());
  const { secciones, capitulos } = leerContenido(lineas);
  const claves = leerClaves(lineas);

  const inicio = lineas.findIndex((l, i) => i > 400 && /^Capítulo 01\.?$/.test(l));
  // Las notas también empiezan renglones con «Capítulo 85…»: solo cuenta el capítulo que sigue.
  const orden = [...capitulos.keys()];
  const esTituloDe = (c, linea, despues) => {
    const inicioTitulo = c.titulo.slice(0, 12);
    return linea.includes(inicioTitulo) || (despues ?? '').startsWith(inicioTitulo);
  };
  const siguiente = (c) => orden[c ? orden.indexOf(c.codigo) + 1 : 0];
  const fin = lineas.findIndex((l) => /^Artículo 2o\.-/.test(l));
  let cap = null;
  let item = null; // último elemento abierto que puede recibir texto que sigue en otra línea
  let fraccion = null;
  let ultimaPartida = '';
  const vistas = new Set();
  let seccionActual = null;

  const cerrar = () => {
    item = null;
    fraccion = null;
  };

  for (let i = inicio; i < fin; i++) {
    const l = lineas[i];
    if (!l || esEncabezado(l)) continue;
    const mc = l.match(/^Capítulo (\d\d)\.?(?: .*)?$/);
    if (mc && mc[1] === siguiente(cap) && esTituloDe(capitulos.get(mc[1]), l, lineas.slice(i + 1, i + 12).find((x) => x && !esEncabezado(x)))) {
      cap = capitulos.get(mc[1]);
      if (seccionActual) cap.seccion = seccionActual;
      cap.items = [];
      ultimaPartida = '';
      cerrar();
      continue;
    }
    if (!cap) continue;
    const ms0 = l.match(ROMANOS);
    const sec = ms0 && secciones.find((x) => x.n === ms0[1]);
    const despues = lineas.slice(i + 1, i + 12).find((x) => x && !esEncabezado(x)) ?? '';
    if (ms0 && !sec && despues && despues === despues.toUpperCase() && /[A-Z]/.test(despues)) {
      // Sección que falta en el índice del documento (la X): su título son los renglones en mayúsculas.
      let t = '';
      for (let j = i + 1; j < i + 8 && lineas[j] && lineas[j] === lineas[j].toUpperCase(); j++) t += ' ' + lineas[j];
      secciones.push({ n: ms0[1], t: t.trim(), capitulos: [] });
      seccionActual = ms0[1];
      ultimaPartida = '';
      cerrar();
      continue;
    }
    if (sec && despues.startsWith(sec.t.slice(0, 12))) {
      seccionActual = sec.n;
      // Las notas de la sección siguiente no son parte del último capítulo.
      ultimaPartida = '';
      cerrar();
      continue;
    }

    const mp = l.match(RE_PARTIDA);
    if (mp && mp[1] === cap.codigo && `${mp[1]}.${mp[2]}` > ultimaPartida && (!mp[3] || /^[A-ZÁÉÍÓÚÑ¿"“]/.test(mp[3]))) {
      ultimaPartida = `${mp[1]}.${mp[2]}`;
      fraccion = null;
      item = { tipo: 'p', codigo: ultimaPartida, texto: mp[3] ?? '' };
      cap.items.push(item);
      continue;
    }
    if (!ultimaPartida) continue; // todavía son las notas del capítulo

    const mf = l.match(RE_FRACCION);
    if (mf && mf[1].startsWith(cap.codigo) && vistas.has(mf[1])) {
      // Renglón de NICO con la fracción repetida, o una fracción citada dentro de un texto.
      item = null;
      if (fraccion) fraccion.cerrada = true;
      continue;
    }
    if (mf && mf[1].startsWith(cap.codigo)) {
      vistas.add(mf[1]);
      item = null;
      fraccion = { tipo: 'f', codigo: mf[1], regs: [], resto: '', cerrada: false };
      cap.items.push(fraccion);
      leerResto(fraccion, mf[3] ?? '');
      continue;
    }
    const ms = l.match(RE_SUB);
    if (ms && ms[1].startsWith(cap.codigo)) {
      fraccion = null;
      item = { tipo: 's', codigo: ms[1], nivel: (ms[2] ?? '').length, texto: ms[3] ?? '' };
      cap.items.push(item);
      continue;
    }
    const mg = l.match(RE_GRUPO);
    if (mg) {
      fraccion = null;
      item = { tipo: 'g', nivel: mg[1].length, texto: mg[2] ?? '' };
      cap.items.push(item);
      continue;
    }
    if (RE_NICO.test(l)) {
      item = null;
      if (fraccion) fraccion.cerrada = true;
      continue;
    }
    if (/^(Notas?|Nota Nacional|Notas Nacionales|Notas de subpartida)\.?:?$/.test(l)) {
      cerrar();
      continue;
    }
    if (fraccion) {
      if (!fraccion.cerrada) leerResto(fraccion, l);
      else if (RE_SOLO_CLAVES.test(l)) fraccion.regs.push(l);
      continue;
    }
    if (item) item.texto = (item.texto + ' ' + l).trim();
  }

  for (const c of capitulos.values()) {
    if (!c.items) continue;
    const items = [];
    for (const it of c.items) {
      if (it.tipo === 'f') {
        it.regs = partirClaves(it.regs.join(''), claves);
        items.push(it);
        continue;
      }
      // Subpartidas sin desdoblar (0501.00) no llevan guiones: cuelgan directo de la partida.
      if (it.tipo === 's' && !it.nivel) it.nivel = 1;
      // A veces el renglón de guiones queda pegado al texto anterior: «…85.28. - Teléfonos…».
      const [primero, ...resto] = it.texto.replace(/\s+/g, ' ').trim().split(/(?<=[.:;]) (?=-+ [A-ZÁÉÍÓÚÑ"“])/);
      it.texto = primero;
      items.push(it);
      for (const g of resto) {
        const m = g.match(/^(-+) (.*)$/);
        items.push({ tipo: 'g', nivel: m[1].length, texto: m[2] });
      }
    }
    c.items = items;
  }

  const romano = (r) => [...r].reduce((a, ch, k, arr) => {
    const v = { I: 1, V: 5, X: 10, L: 50 }[ch];
    return a + (v < ({ I: 1, V: 5, X: 10, L: 50 }[arr[k + 1]] ?? 0) ? -v : v);
  }, 0);
  secciones.sort((a, b) => romano(a.n) - romano(b.n));
  for (const sec of secciones) sec.capitulos = [...capitulos.values()].filter((c) => c.seccion === sec.n).map((c) => c.codigo);
  return {
    secciones: secciones.map((s) => ({ n: s.n, t: s.t, c: s.capitulos })),
    capitulos: [...capitulos.values()].filter((c) => c.items).map((c) => ({ ...c, items: c.items })),
    claves,
  };
}

/** Junta el texto de la fracción hasta encontrar «UMT IMP EXP [claves]». */
function leerResto(f, linea) {
  f.resto = (f.resto + ' ' + linea).trim();
  const m = f.resto.match(RE_CIERRE);
  if (m) {
    f.cerrada = true;
    if (m[4]) f.regs.push(m[4]);
  }
}

/**
 * «SAD; SEM;PACIC;C» + «UP» → ['SAD', 'SEM', 'PACIC', 'CUP']. Cuando una clave aplica solo a
 * ciertos NICO, el PDF los pone después de la clave («SAL 01 02»): sale como 'SAL:01,02'.
 * Se descartan restos del encabezado de la tabla que se cuelan al cortar la página.
 */
export function partirClaves(texto, claves) {
  const conocidas = Object.keys(claves).sort((a, b) => b.length - a.length);
  const salida = new Map(); // clave → Set de NICO (vacío = toda la fracción)
  let ultima = null;
  const agregar = (clave, nicos) => {
    if (!salida.has(clave)) salida.set(clave, new Set());
    for (const n of nicos) salida.get(clave).add(n);
    ultima = clave;
  };
  let resto = texto.replace(/\s+/g, '').replace(/IMPUESTODE(IMP\.|EXP\.)?/g, ';').replace(/Prohibida/g, ';');
  for (let t of resto.split(';')) {
    while (t) {
      const digitos = t.match(/^(\d\d)+/);
      if (digitos) {
        if (ultima) agregar(ultima, digitos[0].match(/\d\d/g));
        t = t.slice(digitos[0].length);
        continue;
      }
      const clave = conocidas.find((k) => t.startsWith(k));
      if (!clave) break; // texto suelto que no es clave
      agregar(clave, []);
      t = t.slice(clave.length);
    }
  }
  return [...salida].map(([k, n]) => (n.size ? `${k}:${[...n].sort().join(',')}` : k));
}
