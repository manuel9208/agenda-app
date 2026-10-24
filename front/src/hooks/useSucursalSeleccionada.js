import { useState } from 'react';

const STORAGE_KEY = 'agenda_sucursal_id';

export default function useSucursalSeleccionada() {
  const [sucursalId, setSucursalIdState] = useState(() => {
    const guardado = localStorage.getItem(STORAGE_KEY);
    return guardado ? Number(guardado) : null;
  });

  function setSucursalId(id) {
    setSucursalIdState(id);
    if (id) localStorage.setItem(STORAGE_KEY, String(id));
  }

  return [sucursalId, setSucursalId];
}