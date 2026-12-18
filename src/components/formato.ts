const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «2026-10-14» → «14 de octubre de 2026». */
export function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** Los títulos de sección vienen en mayúsculas: se leen mejor en tipo oración. */
export function tipoOracion(texto: string): string {
  const bajo = texto.toLocaleLowerCase('es-MX');
  return bajo.charAt(0).toLocaleUpperCase('es-MX') + bajo.slice(1);
}

/** Cómo se lee un arancel: «15» → «15 %», «Ex.» → «Exento». */
export function arancel(valor: string): string {
  if (/^\d+(\.\d+)?$/.test(valor)) return `${valor} %`;
  if (valor === 'Ex.') return 'Exento';
  return valor;
}

export const esPorcentaje = (valor: string) => /^\d+(\.\d+)?$/.test(valor);

const UNIDADES: Record<string, string> = {
  Kg: 'Kilogramo',
  Pza: 'Pieza',
  Cbza: 'Cabeza',
  L: 'Litro',
  'M²': 'Metro cuadrado',
  'M³': 'Metro cúbico',
  M: 'Metro lineal',
  Par: 'Par',
  G: 'Gramo',
  KWH: 'Kilowatt hora',
  Barr: 'Barril',
  CARAT: 'Quilate',
  Mll: 'Millar',
};
export const nombreUnidad = (u: string) => UNIDADES[u] ?? u;
