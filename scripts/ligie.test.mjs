import { describe, expect, it } from 'vitest';
import { analizarLigie, partirClaves } from './ligie.mjs';

const CLAVES = { SAD: 'Agricultura', SEM: 'Medio ambiente', PACIC: 'Canasta', CUP: 'Cupo', NOM: 'NOM', FR_I: 'Franja I', FR_II: 'Franja II', EMB: 'Embargos' };

describe('partirClaves', () => {
  it('une renglones cortados y separa claves pegadas', () => {
    expect(partirClaves('SAD;SEM;PACIC;C' + 'UP', CLAVES)).toEqual(['SAD', 'SEM', 'PACIC', 'CUP']);
    expect(partirClaves('FR_I; FR_II;EMBSAD', CLAVES)).toEqual(['FR_I', 'FR_II', 'EMB', 'SAD']);
  });

  it('guarda los NICO a los que se limita una clave y descarta restos del encabezado', () => {
    expect(partirClaves('NOM 01 02; SAD', CLAVES)).toEqual(['NOM:01,02', 'SAD']);
    expect(partirClaves('SEMIMPUESTODE', CLAVES)).toEqual(['SEM']);
  });
});

// Fragmento con la forma del texto que deja pdftotext -raw de la LIGIE unificada.
const TEXTO = `Contenido
TARIFA ........ 1
Sección I. ........ 1
ANIMALES VIVOS Y PRODUCTOS DEL REINO ANIMAL ........ 1
Capítulo 01. ........ 1
Animales vivos ........ 1
Anexo I ........ 9
Índice de abreviaturas
SAD; Agricultura
SEM; ACUERDO de medio
ambiente
FR_I; Franja I
FR_II; Franja II
EMB; Embargos
LEY DE LOS IMPUESTOS GENERALES
${'relleno\n'.repeat(400)}Sección I.
ANIMALES VIVOS Y PRODUCTOS DEL REINO ANIMAL
Capítulo 01.
Animales vivos
Nota.
1. Este Capítulo comprende todos los animales vivos, excepto:
03.01, 03.06 o 03.08;
CÓDIGO
01.01
Caballos, asnos, mulos y
burdéganos, vivos.
- Caballos:
0101.21 -- Reproductores de raza pura.
0101.21.01 00 Reproductores de raza pura. Cbza 10 Ex.
FR_I; FR_II;
EMB; SAD
0101.29 -- Los demás.
0101.29.99 Los demás. Pza 20 Ex. SAD; SEM
01 Para saltos o carreras.
99 Los demás.
-
Los demás
équidos:
0101.30 -- Asnos.
Artículo 2o.- Las Reglas Generales`;

describe('analizarLigie', () => {
  const r = analizarLigie(TEXTO);

  it('saca secciones, capítulos y la leyenda de claves', () => {
    expect(r.secciones).toEqual([{ n: 'I', t: 'ANIMALES VIVOS Y PRODUCTOS DEL REINO ANIMAL', c: ['01'] }]);
    expect(r.capitulos.map((c) => [c.codigo, c.titulo])).toEqual([['01', 'Animales vivos']]);
    expect(r.claves.SEM).toBe('ACUERDO de medio ambiente');
  });

  it('arma partidas, grupos, subpartidas y fracciones con sus claves', () => {
    expect(r.capitulos[0].items.map((i) => [i.tipo, i.codigo ?? '', i.nivel ?? 0, i.texto ?? i.regs.join(' ')])).toEqual([
      ['p', '01.01', 0, 'Caballos, asnos, mulos y burdéganos, vivos.'],
      ['g', '', 1, 'Caballos:'],
      ['s', '0101.21', 2, 'Reproductores de raza pura.'],
      ['f', '0101.21.01', 0, 'FR_I FR_II EMB SAD'],
      ['s', '0101.29', 2, 'Los demás.'],
      ['f', '0101.29.99', 0, 'SAD SEM'],
      ['g', '', 1, 'Los demás équidos:'],
      ['s', '0101.30', 2, 'Asnos.'],
    ]);
  });
});
