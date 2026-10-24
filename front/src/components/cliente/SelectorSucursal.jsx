import { useEffect, useState } from 'react';
import { obtenerSucursalesPublico } from '../../services/sucursalesPublicoService';

export default function SelectorSucursal({ sucursalId, onCambiar }) {
  const [sucursales, setSucursales] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    async function cargar() {
      try {
        const data = await obtenerSucursalesPublico();
        setSucursales(data);
        if (!sucursalId && data.length > 0) {
          onCambiar(data[0].id);
        }
      } catch (error) {
        console.error('Error al cargar sucursales:', error);
      } finally {
        setCargando(false);
      }
    }
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (cargando) {
    return <div className="h-10 w-36 bg-gray-100 rounded-xl animate-pulse" />;
  }

  return (
    <select
      value={sucursalId || ''}
      onChange={(e) => onCambiar(Number(e.target.value))}
      className="h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-primario/30"
    >
      {sucursales.map((s) => (
        <option key={s.id} value={s.id}>{s.nombre}</option>
      ))}
    </select>
  );
}