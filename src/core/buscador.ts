import { digitosDeCodigo, palabras, palabrasDeConsulta } from './texto';

/** Un renglón de la Tarifa tal como viene en busqueda.json: [código, texto, padre, arancel de importación]. */
export type Nodo = [codigo: string, texto: string, padre: number, importacion?: string];

export type Tipo = 'partida' | 'subpartida' | 'fraccion' | 'nico' | 'grupo';

export interface Resultado {
  codigo: string;
  tipo: Exclude<Tipo, 'nico' | 'grupo'>;
  texto: string;
  /** Textos de los niveles de arriba, de la partida hacia abajo. */
  contexto: string[];
  importacion?: string;
  /** NICO que hizo coincidir la búsqueda, si fue uno. */
  nico?: { codigo: string; texto: string };
}

export interface Respuesta {
  consulta: string;
  total: number;
  resultados: Resultado[];
}

export function tipoDe(codigo: string): Tipo {
  if (!codigo) return 'grupo';
  if (/^\d\d\.\d\d$/.test(codigo)) return 'partida';
  if (/^\d{4}\.\d\d$/.test(codigo)) return 'subpartida';
  if (/^\d{4}\.\d\d\.\d\d$/.test(codigo)) return 'fraccion';
  return 'nico';
}

const PESO_PROPIO = 3;
const PESO_NICO = 2;
const PESO_ARRIBA = 1;

/**
 * Índice propio de la TIGIE. Cada nodo guarda sus palabras; una fracción coincide si cada
 * palabra buscada aparece en su texto, en uno de sus NICO o en algún nivel de arriba (así
 * «Los demás.» se encuentra por lo que dicen su partida y su subpartida).
 */
export class Indice {
  private readonly nodos: Nodo[];
  private readonly vocabulario: string[] = [];
  private readonly propias: Uint32Array[];
  private readonly arriba: number[][];
  private readonly nicos = new Map<number, number[]>();
  private readonly candidatos: number[] = [];

  constructor(nodos: Nodo[]) {
    this.nodos = nodos;
    const ids = new Map<string, number>();
    this.propias = nodos.map(([, texto]) => {
      const unicas = new Set<number>();
      for (const p of palabras(texto)) {
        let id = ids.get(p);
        if (id === undefined) {
          id = ids.size;
          ids.set(p, id);
        }
        unicas.add(id);
      }
      return Uint32Array.from(unicas);
    });
    this.vocabulario = [...ids.keys()];

    this.arriba = nodos.map(() => []);
    nodos.forEach(([codigo, , padre], i) => {
      if (padre >= 0) this.arriba[i] = [padre, ...this.arriba[padre]];
      const tipo = tipoDe(codigo);
      if (tipo === 'nico') {
        const lista = this.nicos.get(padre) ?? [];
        lista.push(i);
        this.nicos.set(padre, lista);
      } else if (tipo !== 'grupo') this.candidatos.push(i);
    });
  }

  get tamano(): number {
    return this.nodos.length;
  }

  buscar(consulta: string, limite = 60): Respuesta {
    const digitos = digitosDeCodigo(consulta);
    const encontrados = digitos ? this.porCodigo(digitos) : this.porTexto(consulta);
    return {
      consulta,
      total: encontrados.length,
      resultados: encontrados.slice(0, limite).map(([i, nico]) => this.resultado(i, nico)),
    };
  }

  /** Por código: primero el nivel exacto y luego todo lo que cuelga de él. */
  private porCodigo(digitos: string): [number, number | undefined][] {
    const salida: [number, number | undefined, number][] = [];
    for (const i of this.candidatos) {
      const propio = this.nodos[i][0].replace(/\D/g, '');
      if (propio.startsWith(digitos)) salida.push([i, undefined, propio.length]);
      else if (digitos.length > 8 && digitos.startsWith(propio) && propio.length === 8) {
        // Fracción con NICO: «8471300100» lleva a la fracción, con ese NICO marcado.
        const nico = (this.nicos.get(i) ?? []).find((n) => this.nodos[n][0].replace(/\D/g, '') === digitos);
        const tieneCeros = digitos.endsWith('00');
        if (nico !== undefined || tieneCeros) salida.push([i, nico, 0]);
      }
    }
    // El nivel que se escribió va primero; dentro de cada nivel, en el orden de la Tarifa.
    return salida
      .sort((a, b) => (a[2] === b[2] ? a[0] - b[0] : a[2] - b[2]))
      .map(([i, n]) => [i, n]);
  }

  private porTexto(consulta: string): [number, number | undefined][] {
    const buscadas = palabrasDeConsulta(consulta);
    if (!buscadas.length) return [];
    const exacto = this.puntuar(buscadas, 0);
    if (exacto.length) return exacto;
    // Sin resultados: se relaja cada palabra a su principio («deportivo» encuentra «deporte»).
    return this.puntuar(buscadas, 5);
  }

  private puntuar(buscadas: string[][], recorte: number): [number, number | undefined][] {
    // Cada palabra buscada vale por todas las del vocabulario que empiezan igual («motoc» → motocicleta);
    // las de menos de cinco letras tienen que ser exactas para no confundir «tenis» con «teñidos».
    const conjuntos = buscadas.map((alternativas) => {
      const prefijos = alternativas.map((a) => (recorte && a.length > recorte ? a.slice(0, recorte) : a));
      const ids = new Set<number>();
      this.vocabulario.forEach((v, id) => {
        if (prefijos.some((b) => (b.length >= 5 ? v.startsWith(b) : v === b))) ids.add(id);
      });
      return ids;
    });
    if (conjuntos.some((c) => c.size === 0)) return [];

    const posicion = (nodo: number, ids: Set<number>) => this.propias[nodo].findIndex((p) => ids.has(p));
    const tiene = (nodo: number, ids: Set<number>) => posicion(nodo, ids) >= 0;
    const puntuados: [number, number | undefined, number][] = [];
    for (const i of this.candidatos) {
      let puntos = 0;
      let nicoUsado: number | undefined;
      let todas = true;
      for (const ids of conjuntos) {
        const pos = posicion(i, ids);
        if (pos >= 0) {
          // Vale más si la palabra está al principio: «Tornillos, pernos…» antes que «…con tornillos».
          puntos += PESO_PROPIO + (pos === 0 ? 2 : pos < 3 ? 1 : 0);
          continue;
        }
        const nico = this.nicos.get(i)?.find((n) => tiene(n, ids));
        if (nico !== undefined) {
          puntos += PESO_NICO;
          nicoUsado ??= nico;
          continue;
        }
        if (this.arriba[i].some((a) => tiene(a, ids))) {
          puntos += PESO_ARRIBA;
          continue;
        }
        todas = false;
        break;
      }
      if (todas) puntuados.push([i, nicoUsado, puntos]);
    }
    // Más puntos primero; a igualdad, en el orden de la Tarifa.
    return puntuados.sort((a, b) => b[2] - a[2] || a[0] - b[0]).map(([i, n]) => [i, n]);
  }

  private resultado(i: number, nico?: number): Resultado {
    const [codigo, texto, , importacion] = this.nodos[i];
    return {
      codigo,
      tipo: tipoDe(codigo) as Resultado['tipo'],
      texto,
      contexto: [...this.arriba[i]].reverse().map((a) => this.nodos[a][1]),
      ...(importacion ? { importacion } : {}),
      ...(nico !== undefined ? { nico: { codigo: this.nodos[nico][0].slice(-2), texto: this.nodos[nico][1] } } : {}),
    };
  }
}
