import { describe, expect, it } from 'vitest';
import { enlaceArancel, tasaParaArancel } from './arancel';
import { Indice, type Nodo } from './buscador';
import { ancestros, leerClave, type Fila } from './datos';
import { escribirRuta, leerRuta } from './ruta';
import { digitosDeCodigo, palabras, raiz } from './texto';

const NODOS: Nodo[] = [
  ['64.03', 'Calzado con suela de caucho, plástico, cuero natural o regenerado y parte superior de cuero natural.', -1],
  ['', 'Los demás calzados:', 0],
  ['6403.99', 'Los demás.', 1],
  ['6403.99.99', 'Los demás.', 2, '35'],
  ['6403.99.99.01', 'Para hombres o jóvenes.', 3],
  ['84.71', 'Máquinas automáticas para tratamiento o procesamiento de datos y sus unidades.', -1],
  ['8471.30', 'Máquinas automáticas para tratamiento o procesamiento de datos, portátiles.', 5],
  ['8471.30.01', 'Máquinas automáticas para tratamiento o procesamiento de datos, portátiles, de peso inferior o igual a 10 kg.', 6, 'Ex.'],
];

describe('texto', () => {
  it('quita acentos, plurales y palabras vacías', () => {
    expect(palabras('Los Máquinas de café')).toEqual(['maquin', 'cafe']);
    expect(raiz('motores')).toBe('motor');
    expect(raiz('zapatos')).toBe(raiz('zapato'));
    expect(raiz('aguacates')).toBe(raiz('aguacate'));
  });

  it('reconoce un código escrito con o sin puntos', () => {
    expect(digitosDeCodigo('8471.30.01')).toBe('84713001');
    expect(digitosDeCodigo('8471 30')).toBe('847130');
    expect(digitosDeCodigo('laptop')).toBeNull();
  });
});

describe('Indice', () => {
  const indice = new Indice(NODOS);

  it('encuentra «Los demás.» por el texto de su partida', () => {
    const r = indice.buscar('calzado');
    expect(r.resultados.map((x) => x.codigo)).toEqual(['64.03', '6403.99', '6403.99.99']);
    expect(r.resultados[2].contexto[0]).toMatch(/^Calzado con suela/);
    expect(r.resultados[2].importacion).toBe('35');
  });

  it('marca el NICO que hizo coincidir la búsqueda', () => {
    const r = indice.buscar('calzado hombres');
    expect(r.resultados).toHaveLength(1);
    expect(r.resultados[0]).toMatchObject({ codigo: '6403.99.99', nico: { codigo: '01', texto: 'Para hombres o jóvenes.' } });
  });

  it('busca por prefijo y sin acentos', () => {
    expect(indice.buscar('maquinas portat').resultados.map((x) => x.codigo)).toEqual(['8471.30', '8471.30.01']);
  });

  it('busca por código: primero el nivel escrito y luego lo que cuelga', () => {
    expect(indice.buscar('8471').resultados.map((x) => x.codigo)).toEqual(['84.71', '8471.30', '8471.30.01']);
    expect(indice.buscar('8471.30.01.00').resultados.map((x) => x.codigo)).toEqual(['8471.30.01']);
    expect(indice.buscar('6403999901').resultados[0].nico?.codigo).toBe('01');
  });

  it('no devuelve nada si una palabra no aparece', () => {
    expect(indice.buscar('calzado bicicleta').total).toBe(0);
  });
});

describe('ruta', () => {
  it('ida y vuelta', () => {
    for (const hash of ['#/', '#/capitulo/84', '#/fraccion/8471.30.01', '#/fraccion/6403.99.99.01', '#/buscar/caf%C3%A9%20tostado']) {
      expect(escribirRuta(leerRuta(hash))).toBe(hash);
    }
  });

  it('acepta la fracción sin puntos y descarta lo que no entiende', () => {
    expect(leerRuta('#/fraccion/84713001')).toEqual({ vista: 'fraccion', fraccion: '8471.30.01' });
    expect(leerRuta('#/fraccion/847')).toEqual({ vista: 'inicio' });
    expect(leerRuta('#/otra')).toEqual({ vista: 'inicio' });
  });
});

describe('enlace a Arancel', () => {
  const decodificar = (url: string) => {
    const b64 = url.split('#')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  };

  it('arma una simulación de versión 1 con la fracción y su arancel', () => {
    const s = decodificar(enlaceArancel('6403.99.99', '01', 'Para hombres o jóvenes.', '35'));
    expect(s).toEqual([1, 'FOB', 'USD', 'EUR', '', '', '0', '0', '0', [['Para hombres o jóvenes.', '6403.99.99.01', '', '35', 0, '0', 'general']]]);
  });

  it('respeta el límite de 200 caracteres de Arancel', () => {
    const s = decodificar(enlaceArancel('8471.30.01', undefined, 'x'.repeat(500), 'Ex.'));
    expect(s[9][0][0].length).toBeLessThanOrEqual(200);
    expect(s[9][0][3]).toBe('0');
  });

  it('deja en blanco las tasas que no son un porcentaje', () => {
    expect(tasaParaArancel('AMX (20%+0.36 Dls por Kg de azúcar)')).toBe('');
    expect(tasaParaArancel('Prohibida')).toBe('');
    expect(tasaParaArancel('7.5')).toBe('7.5');
  });
});

describe('datos', () => {
  it('lee claves con NICO', () => {
    expect(leerClave('NOM:01,02')).toEqual({ clave: 'NOM', nicos: ['01', '02'] });
    expect(leerClave('SAD')).toEqual({ clave: 'SAD', nicos: [] });
  });

  it('sube por los niveles de guiones hasta la partida', () => {
    const filas: Fila[] = [
      { t: 'p', c: '01.01', d: 'Caballos, asnos, mulos y burdéganos, vivos.' },
      { t: 'g', v: 1, d: 'Caballos:' },
      { t: 's', c: '0101.21', v: 2, d: 'Reproductores de raza pura.' },
      { t: 'f', c: '0101.21.01', d: 'Reproductores de raza pura.', u: 'Cbza', i: '10', e: 'Ex.', r: [], n: [] },
      { t: 's', c: '0101.29', v: 2, d: 'Los demás.' },
      { t: 'f', c: '0101.29.99', d: 'Los demás.', u: 'Pza', i: '20', e: 'Ex.', r: [], n: [] },
    ];
    expect(ancestros(filas, 5).map((f) => f.d)).toEqual(['Caballos, asnos, mulos y burdéganos, vivos.', 'Caballos:', 'Los demás.']);
  });
});
