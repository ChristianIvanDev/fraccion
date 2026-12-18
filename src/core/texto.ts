/** Minúsculas y sin acentos: «Máquinas» y «maquinas» se encuentran igual. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ñ/g, 'n');
}

/**
 * Raíz sencilla para español: quita el plural y la vocal final, así «zapatos» y «zapato»,
 * «motores» y «motor» o «aguacates» y «aguacate» quedan igual. No busca ser un lematizador.
 */
export function raiz(palabra: string): string {
  let p = palabra;
  if (p.length > 3 && p.endsWith('s')) p = p.slice(0, -1);
  if (p.length > 4 && /[aeo]$/.test(p)) p = p.slice(0, -1);
  return p;
}

/**
 * Palabras de uso común que la Tarifa nombra de otra forma. Solo se agregan alternativas: la
 * palabra original también se busca.
 */
export const EQUIVALENCIAS: Record<string, string[]> = {
  zapato: ['calzado'],
  celular: ['telefono'],
  computadora: ['procesamiento'],
  computador: ['procesamiento'],
  laptop: ['procesamiento'],
  pc: ['procesamiento'],
  carro: ['automovil'],
  coche: ['automovil'],
  auto: ['automovil'],
  jitomate: ['tomate'],
  playera: ['camiseta'],
  refresco: ['bebida'],
  llanta: ['neumatico'],
  foco: ['lampara'],
};

/** Palabras que no ayudan a distinguir una fracción de otra. */
const VACIAS = new Set(
  'a al con de del e el en la las lo los o para por que se sin su sus u un una y incluso demas excepto otra otro otras otros cual cuales como'.split(' '),
);

/** Palabras de un texto, ya normalizadas y reducidas a su raíz. */
export function palabras(texto: string): string[] {
  const salida: string[] = [];
  for (const p of normalizar(texto).split(/[^a-z0-9]+/)) {
    if (!p || VACIAS.has(p)) continue;
    // Los números sueltos («10», «4.75») casi nunca son lo que se busca en un texto.
    if (/^\d+$/.test(p) && p.length < 3) continue;
    salida.push(raiz(p));
  }
  return salida;
}

/** Solo los dígitos de lo que se escribió, si parece un código («8471.30», «8471 30 01»). */
export function digitosDeCodigo(consulta: string): string | null {
  const limpio = consulta.trim();
  if (!/^[\d.\s-]+$/.test(limpio)) return null;
  const digitos = limpio.replace(/\D/g, '');
  return digitos.length >= 2 && digitos.length <= 10 ? digitos : null;
}

/**
 * Lo que se buscó, palabra por palabra: cada una con sus alternativas (su raíz y las
 * equivalencias de uso común). Basta con que coincida una de las alternativas.
 */
export function palabrasDeConsulta(consulta: string): string[][] {
  const salida: string[][] = [];
  for (const p of normalizar(consulta).split(/[^a-z0-9]+/)) {
    if (!p || VACIAS.has(p)) continue;
    const singular = p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p;
    const extra = EQUIVALENCIAS[p] ?? EQUIVALENCIAS[singular] ?? [];
    salida.push([...new Set([raiz(p), ...extra.map(raiz)])]);
  }
  return salida;
}
