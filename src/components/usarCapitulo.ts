import { useEffect, useState } from 'react';
import { cargarCapitulo, type Capitulo } from '../core/datos';

export function usarCapitulo(codigo: string) {
  const [estado, setEstado] = useState<{ codigo: string; capitulo?: Capitulo; error?: string }>({ codigo });
  useEffect(() => {
    let vigente = true;
    cargarCapitulo(codigo).then(
      (capitulo) => vigente && setEstado({ codigo, capitulo }),
      (e: Error) => vigente && setEstado({ codigo, error: e.message }),
    );
    return () => {
      vigente = false;
    };
  }, [codigo]);
  return estado.codigo === codigo ? estado : { codigo };
}
