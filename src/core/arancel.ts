/**
 * Enlace a Arancel (https://christianivandev.github.io/arancel/), el simulador de pedimentos.
 * Arancel guarda toda la simulación en el hash como JSON compacto en base64url (versión 1):
 *   [1, incoterm, moneda, otraMoneda, equivalencia, tipoCambio, fletes, seguros, otros, partidas]
 * con cada partida como [descripción, fracción, valor, tasa IGI, preferencial, tasa IEPS, IVA].
 * Aquí se arma una simulación nueva con una sola partida: la fracción y su arancel ya puestos.
 */
// Arancel se publica junto a Fracción, así que se enlaza como carpeta vecina; en la raíz (desarrollo) no hay vecina.
const BASE = import.meta.env.BASE_URL;
export const URL_ARANCEL = BASE === '/' ? 'https://christianivandev.github.io/arancel/' : `${BASE}../arancel/`;

function aBase64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Tasa que entiende Arancel: «15» queda igual, «Ex.» es 0; las mixtas o prohibidas se dejan en blanco. */
export function tasaParaArancel(importacion: string): string {
  if (/^\d+(\.\d+)?$/.test(importacion)) return importacion;
  if (importacion === 'Ex.') return '0';
  return '';
}

export function enlaceArancel(fraccion: string, nico: string | undefined, descripcion: string, importacion: string): string {
  const codigo = nico ? `${fraccion}.${nico}` : fraccion;
  const texto = descripcion.length > 200 ? `${descripcion.slice(0, 197)}…` : descripcion;
  const partida = [texto, codigo, '', tasaParaArancel(importacion), 0, '0', 'general'];
  const simulacion = [1, 'FOB', 'USD', 'EUR', '', '', '0', '0', '0', [partida]];
  return `${URL_ARANCEL}#${aBase64Url(JSON.stringify(simulacion))}`;
}
