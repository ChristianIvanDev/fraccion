import { useCallback, useEffect, useRef, useState } from 'react';
import type { Respuesta } from './buscador';
import type { Mensaje, Pedido } from './buscador.worker';
import { URL_BUSQUEDA } from './datos';

export type EstadoBuscador = 'apagado' | 'cargando' | 'listo' | 'error';

/**
 * El Worker se crea la primera vez que hace falta (al enfocar el buscador o al abrir un enlace
 * de búsqueda), así la primera carga de la página no descarga el índice.
 */
export function usarBuscador() {
  const worker = useRef<Worker | null>(null);
  const [estado, setEstado] = useState<EstadoBuscador>('apagado');
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [error, setError] = useState('');
  const ultimo = useRef(0);
  const pendiente = useRef<string | null>(null);

  const enviar = (p: Pedido) => worker.current?.postMessage(p);

  const encender = useCallback(() => {
    if (worker.current) return;
    const w = new Worker(new URL('./buscador.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    setEstado('cargando');
    w.onmessage = (e: MessageEvent<Mensaje>) => {
      const m = e.data;
      if (m.tipo === 'listo') {
        setEstado('listo');
        if (pendiente.current !== null) enviar({ tipo: 'buscar', id: ++ultimo.current, consulta: pendiente.current });
      } else if (m.tipo === 'error') {
        setEstado('error');
        setError(m.mensaje);
      } else if (m.id === ultimo.current) setRespuesta(m.respuesta); // se ignoran respuestas viejas
    };
    w.onerror = () => {
      setEstado('error');
      setError('No se pudo iniciar la búsqueda en este navegador.');
    };
    enviar({ tipo: 'cargar', url: new URL(URL_BUSQUEDA, window.location.href).href });
  }, []);

  const buscar = useCallback(
    (consulta: string) => {
      encender();
      pendiente.current = consulta;
      if (estadoRef.current === 'listo') enviar({ tipo: 'buscar', id: ++ultimo.current, consulta });
    },
    [encender],
  );

  const estadoRef = useRef(estado);
  estadoRef.current = estado;

  useEffect(
    () => () => {
      // Al desmontar (también en el doble montaje de desarrollo) se apaga y se puede volver a crear.
      worker.current?.terminate();
      worker.current = null;
      setEstado('apagado');
    },
    [],
  );

  return { estado, respuesta, error, encender, buscar };
}
