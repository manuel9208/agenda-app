import { useEffect, useState } from 'react';
import { obtenerBarberosPorSucursal } from '../../services/citasService';

function pad(n) { return String(n).padStart(2, '0'); }

function separarFechaHora(fechaIso) {
  const d = new Date(fechaIso);
  if (isNaN(d.getTime())) return { fecha: '', hora: '' };
  return {
    fecha: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    hora: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

function hoyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// z-[45]: queda debajo de AlertaModal (z-50) para que los errores se vean encima.
export default function ModalMoverCita({
  visible,
  cita,
  permitirCambiarAtendiente = false,
  cargando = false,
  onCerrar,
  onGuardar,
}) {
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [barberoId, setBarberoId] = useState('');
  const [barberos, setBarberos] = useState([]);
  const [cargandoBarberos, setCargandoBarberos] = useState(false);
  const [errorLocal, setErrorLocal] = useState('');

  useEffect(() => {
    if (!visible || !cita) return undefined;

    const original = separarFechaHora(cita.fecha_hora_inicio);
    setFecha(original.fecha);
    setHora(original.hora);
    setBarberoId(String(cita.barbero_id || ''));
    setErrorLocal('');

    if (!permitirCambiarAtendiente || !cita.sucursal_id) {
      setBarberos([]);
      return undefined;
    }

    let activo = true;
    setCargandoBarberos(true);
    obtenerBarberosPorSucursal(cita.sucursal_id)
      .then((data) => { if (activo) setBarberos(data || []); })
      .catch(() => { if (activo) setBarberos([]); })
      .finally(() => { if (activo) setCargandoBarberos(false); });

    return () => { activo = false; };
  }, [visible, cita, permitirCambiarAtendiente]);

  if (!visible || !cita) return null;

  const original = separarFechaHora(cita.fecha_hora_inicio);
  const cambioAtendiente =
    permitirCambiarAtendiente && barberoId && Number(barberoId) !== Number(cita.barbero_id);
  const sinCambios = fecha === original.fecha && hora === original.hora && !cambioAtendiente;

  const opcionesBarberos = barberos.some((b) => String(b.id) === String(cita.barbero_id))
    ? barberos
    : [{ id: cita.barbero_id, nombre: cita.barbero_nombre || 'Atendiente actual' }, ...barberos];

  function handleSubmit(e) {
    e.preventDefault();
    if (!fecha || !hora) {
      setErrorLocal('Elige la nueva fecha y hora.');
      return;
    }
    if (sinCambios) {
      setErrorLocal('No hiciste ningún cambio.');
      return;
    }
    const payload = { fecha_hora_inicio: `${fecha}T${hora}:00` };
    if (cambioAtendiente) payload.barbero_id = Number(barberoId);
    onGuardar(payload);
  }

  const claseCampo =
    'mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30';

  return (
    <div className="fixed inset-0 z-[45] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm px-4 pb-4 sm:pb-0 animate-fadeIn">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-scaleIn max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold text-gray-900 mb-1">Mover cita</h3>
        <p className="text-sm text-gray-500 mb-5">
          {cita.cliente_nombre || 'Cliente'}{cita.servicio_nombre ? ` · ${cita.servicio_nombre}` : ''}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Nueva fecha</label>
            <input
              type="date"
              value={fecha}
              min={hoyLocal()}
              onChange={(e) => { setFecha(e.target.value); setErrorLocal(''); }}
              required
              className={claseCampo}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Nueva hora</label>
            <input
              type="time"
              step={300}
              value={hora}
              onChange={(e) => { setHora(e.target.value); setErrorLocal(''); }}
              required
              className={claseCampo}
            />
          </div>

          {permitirCambiarAtendiente && (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Atendido por</label>
              {cargandoBarberos ? (
                <div className="mt-1 h-12 bg-gray-100 rounded-xl animate-pulse" />
              ) : (
                <select
                  value={barberoId}
                  onChange={(e) => { setBarberoId(e.target.value); setErrorLocal(''); }}
                  className={claseCampo}
                >
                  {opcionesBarberos.map((b) => (
                    <option key={b.id} value={b.id}>{b.nombre}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          <p className="text-[11px] text-gray-400 ml-1">
            Si el horario ya está ocupado, te pediremos elegir otro.
          </p>

          {errorLocal && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {errorLocal}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onCerrar}
              disabled={cargando}
              className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold active:scale-95 transition-transform disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={cargando}
              className="flex-1 py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
            >
              {cargando ? 'Moviendo...' : 'Mover cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}