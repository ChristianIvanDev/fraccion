/// <reference lib="webworker" />
import { Indice, type Nodo } from './buscador';

/**
 * La búsqueda vive en un Web Worker: descargar y preparar el índice de ~20 mil renglones no
 * detiene la página, y cada tecla se contesta sin trabar el campo de texto.
 */
export type Pedido = { tipo: 'cargar'; url: string } | { tipo: 'buscar'; id: number; consulta: string };
export type Mensaje =
  | { tipo: 'listo'; nodos: number }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'resultados'; id: number; respuesta: ReturnType<Indice['buscar']> };

let indice: Indice | null = null;
const responder = (m: Mensaje) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

self.onmessage = async (e: MessageEvent<Pedido>) => {
  const pedido = e.data;
  if (pedido.tipo === 'cargar') {
    try {
      const r = await fetch(pedido.url);
      if (!r.ok) throw new Error(`No se pudo descargar el índice (${r.status}).`);
      indice = new Indice((await r.json()) as Nodo[]);
      responder({ tipo: 'listo', nodos: indice.tamano });
    } catch (err) {
      responder({ tipo: 'error', mensaje: err instanceof Error ? err.message : 'No se pudo preparar la búsqueda.' });
    }
  } else if (pedido.tipo === 'buscar' && indice) {
    responder({ tipo: 'resultados', id: pedido.id, respuesta: indice.buscar(pedido.consulta) });
  }
};
