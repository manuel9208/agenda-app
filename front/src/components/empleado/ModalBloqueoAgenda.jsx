import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { obtenerSucursalesPublico } from '../../services/sucursalesPublicoService';

const DURACIONES_RAPIDAS = [15, 30, 45, 60, 90];

function obtenerFechaHoraLocal(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const año = date.getFullYear();
  const mes = pad(date.getMonth() + 1);
  const dia = pad(date.getDate());
  const horas = pad(date.getHours());
  const minutos = pad(date.getMinutes());
  return `${año}-${mes}-${dia}T${horas}:${minutos}`;
}

export default function ModalBloqueoAgenda({ visible, onCerrar, onCrear, cargando }) {
  const { usuario } = useAuth();

  const [sucursalId, setSucursalId] = useState(usuario?.sucursal_id || '');
  const [sucursales, setSucursales] = useState([]);
  const [inicio, setInicio] = useState(obtenerFechaHoraLocal());
  const [duracion, setDuracion] = useState(30);
  const [motivo, setMotivo] = useState('');

  useEffect(() => {
    if (!usuario?.sucursal_id) {
      obtenerSucursalesPublico().then(setSucursales).catch(() => {});
    }
  }, [usuario]);

  useEffect(() => {
    if (visible) {
      setInicio(obtenerFechaHoraLocal());
      setDuracion(30);
      setMotivo('');
    }
  }, [visible]);

  if (!visible) return null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!sucursalId) return;

    const fechaInicio = new Date(inicio);
    const fechaFin = new Date(fechaInicio.getTime() + Number(duracion) * 60000);

    onCrear({
      sucursal_id: Number(sucursalId),
      fecha_hora_inicio: fechaInicio.toISOString(),
      fecha_hora_fin: fechaFin.toISOString(),
      motivo: motivo.trim() || null,
    });
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 animate-fadeIn">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-scaleIn">
        <h3 className="text-lg font-bold text-gray-900 mb-1">Marcar tiempo ocupado</h3>
        <p className="text-sm text-gray-500 mb-5">
          Úsalo cuando atiendas a alguien sin una cita agendada.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!usuario?.sucursal_id && (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Sucursal</label>
              <select
                value={sucursalId}
                onChange={(e) => setSucursalId(e.target.value)}
                required
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
              >
                <option value="">Selecciona una sucursal</option>
                {sucursales.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Inicio</label>
            <input
              type="datetime-local"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              required
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">¿Cuánto tiempo estarás ocupado?</label>
            <div className="flex flex-wrap gap-2 mt-1.5">
              {DURACIONES_RAPIDAS.map((min) => (
                <button
                  type="button"
                  key={min}
                  onClick={() => setDuracion(min)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    Number(duracion) === min
                      ? 'bg-primario text-white border-primario'
                      : 'bg-gray-50 text-gray-600 border-gray-200'
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
            <input
              type="number"
              min="5"
              step="5"
              value={duracion}
              onChange={(e) => setDuracion(e.target.value)}
              className="mt-2 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
              placeholder="O escribe minutos exactos"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Motivo (opcional)</label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Cliente sin cita"
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onCerrar}
              className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold active:scale-95 transition-transform"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={cargando}
              className="flex-1 py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
            >
              {cargando ? 'Guardando...' : 'Marcar ocupado'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}