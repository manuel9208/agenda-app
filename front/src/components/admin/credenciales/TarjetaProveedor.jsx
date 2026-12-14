import { useEffect, useState } from 'react';
import { listarCredenciales, guardarCredenciales, eliminarCredencial } from '../../../services/credencialesService';

export default function TarjetaProveedor({ proveedor, titulo, icono, campos, onGuardado, onError }) {
  const [valores, setValores] = useState({});
  const [previews, setPrevios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function cargar() {
    setCargando(true);
    try {
      const data = await listarCredenciales(proveedor);
      setPrevios(data);
    } catch (error) {
      onError?.(error.response?.data?.error || 'No se pudieron cargar las credenciales.');
    } finally {
      setCargando(false);
    }
  }

  function obtenerPreview(clave) {
    return previews.find((p) => p.clave === clave)?.preview || null;
  }

  async function handleGuardar(e) {
    e.preventDefault();
    const datosLlenos = Object.fromEntries(
      Object.entries(valores).filter(([, v]) => v && v.trim() !== '')
    );
    if (Object.keys(datosLlenos).length === 0) return;

    setGuardando(true);
    try {
      await guardarCredenciales(proveedor, datosLlenos);
      setValores({});
      await cargar();
      onGuardado?.(`${titulo} actualizado correctamente.`);
    } catch (error) {
      onError?.(error.response?.data?.error || `No se pudo guardar ${titulo}.`);
    } finally {
      setGuardando(false);
    }
  }

  async function handleEliminar(clave) {
    try {
      await eliminarCredencial(proveedor, clave);
      await cargar();
      onGuardado?.('Credencial eliminada.');
    } catch (error) {
      onError?.(error.response?.data?.error || 'No se pudo eliminar la credencial.');
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center gap-3 mb-4">
        <span className="text-2xl">{icono}</span>
        <h3 className="font-semibold text-gray-900">{titulo}</h3>
      </div>

      {cargando ? (
        <div className="space-y-2">
          {campos.map((c) => (
            <div key={c.clave} className="h-10 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <form onSubmit={handleGuardar} className="space-y-3">
          {campos.map((campo) => {
            const preview = obtenerPreview(campo.clave);
            return (
              <div key={campo.clave}>
                <label className="text-xs font-semibold text-gray-600 ml-1 flex items-center justify-between">
                  <span>{campo.label}</span>
                  {preview && (
                    <button
                      type="button"
                      onClick={() => handleEliminar(campo.clave)}
                      className="text-[11px] text-red-500 font-semibold"
                    >
                      Quitar
                    </button>
                  )}
                </label>
                <input
                  type={campo.tipo || 'text'}
                  value={valores[campo.clave] || ''}
                  onChange={(e) => setValores((prev) => ({ ...prev, [campo.clave]: e.target.value }))}
                  placeholder={preview ? `Actual: ${preview}` : campo.placeholder}
                  className="mt-1 w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
                />
              </div>
            );
          })}

          <button
            type="submit"
            disabled={guardando}
            className="w-full py-2.5 rounded-xl bg-primario text-white text-sm font-semibold active:scale-95 transition-transform disabled:opacity-60"
          >
            {guardando ? 'Guardando...' : `Guardar ${titulo}`}
          </button>
        </form>
      )}
    </div>
  );
}