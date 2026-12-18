/**
 * Rutas en el hash para que cada vista tenga su enlace y funcione en GitHub Pages sin servidor:
 *   #/                      inicio (secciones y capítulos)
 *   #/capitulo/84           un capítulo completo
 *   #/fraccion/8471.30.01   una fracción (con «.01» de más, un NICO marcado)
 *   #/buscar/zapatos        una búsqueda
 */
export type Ruta =
  | { vista: 'inicio' }
  | { vista: 'capitulo'; capitulo: string; ancla?: string }
  | { vista: 'fraccion'; fraccion: string; nico?: string }
  | { vista: 'buscar'; consulta: string };

export function leerRuta(hash: string): Ruta {
  const partes = hash.replace(/^#\/?/, '').split('/');
  const [vista, ...resto] = partes;
  const valor = decodeURIComponent(resto.join('/'));
  if (vista === 'capitulo' && /^\d\d$/.test(resto[0] ?? '')) {
    const ancla = resto[1] && /^[\d.]+$/.test(resto[1]) ? resto[1] : undefined;
    return { vista: 'capitulo', capitulo: resto[0], ...(ancla ? { ancla } : {}) };
  }
  if (vista === 'fraccion') {
    const d = valor.replace(/\D/g, '');
    if (d.length === 8 || d.length === 10) {
      const fraccion = `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}`;
      return { vista: 'fraccion', fraccion, ...(d.length === 10 ? { nico: d.slice(8) } : {}) };
    }
  }
  if (vista === 'buscar' && valor.trim()) return { vista: 'buscar', consulta: valor };
  return { vista: 'inicio' };
}

export function escribirRuta(ruta: Ruta): string {
  switch (ruta.vista) {
    case 'inicio':
      return '#/';
    case 'capitulo':
      return `#/capitulo/${ruta.capitulo}${ruta.ancla ? `/${ruta.ancla}` : ''}`;
    case 'fraccion':
      return `#/fraccion/${ruta.fraccion}${ruta.nico ? `.${ruta.nico}` : ''}`;
    case 'buscar':
      return `#/buscar/${encodeURIComponent(ruta.consulta)}`;
  }
}

/** Capítulo al que pertenece un código de partida, subpartida o fracción. */
export const capituloDe = (codigo: string) => codigo.replace(/\D/g, '').slice(0, 2);
