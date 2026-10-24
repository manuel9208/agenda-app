import { useEffect, useState } from 'react';
import { obtenerBarberosPorSucursal, crearCitaCliente } from '../../services/citasService';

const HORA_INICIO_DIA = 9;  // 9:00
const HORA_FIN_DIA = 20;    // 20:00
const INTERVALO_MINUTOS = 30;

function generarHorasDisponiblesDelDia() {
  const horas = [];
  for (let h = HORA_INICIO_DIA; h < HORA_FIN_DIA; h++) {
    for (let m = 0; m < 60; m += INTERVALO_MINUTOS) {
      horas.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  }
  return horas;
}

function obtenerFechaMinimaHoy() {
  const hoy = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`;
}

export default function ModalAgendarCita({ visible, servicio, sucursalId, onCerrar, onExito, onError }) {
  const [barberos, setBarberos] = useState([]);
  const [cargandoBarberos, setCargandoBarberos] = useState(true);
  const [barberoId, setBarberoId] = useState('');
  const [fecha, setFecha] = useState(obtenerFechaMinimaHoy());
  const [hora, setHora] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);

  const horasDisponibles = generarHorasDisponiblesDelDia();

  useEffect(() => {
    if (!visible || !sucursalId) return;

    setCargandoBarberos(true);
    setBarberoId('');
    setFecha(obtenerFechaMinimaHoy());
    setHora('');
    setNotas('');

    obtenerBarberosPorSucursal(sucursalId)
      .then((data) => setBarberos(data))
      .catch(() => setBarberos([]))
      .finally(() => setCargandoBarberos(false));
  }, [visible, sucursalId]);

  if (!visible || !servicio) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!barberoId || !fecha || !hora) {
      onError('Selecciona atendiente, fecha y hora para continuar.');
      return;
    }

    const fecha_hora_inicio = `${fecha}T${hora}:00`;

    setGuardando(true);
    try {
      await crearCitaCliente({
        sucursal_id: sucursalId,
        barbero_id: Number(barberoId),
        servicio_id: servicio.id,
        fecha_hora_inicio,
        notas: notas.trim() || null,
      });
      onExito();
    } catch (error) {
      onError(error.response?.data?.error || 'No se pudo agendar la cita. Intenta con otro horario.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 animate-fadeIn">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-scaleIn max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold text-gray-900 mb-1">Agendar cita</h3>
        <p className="text-sm text-gray-500 mb-5">
          {servicio.nombre} · {servicio.duracion_minutos} min · ${Number(servicio.precio).toFixed(2)}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Atendido por</label>
            {cargandoBarberos ? (
              <div className="mt-1 h-12 bg-gray-100 rounded-xl animate-pulse" />
            ) : barberos.length === 0 ? (
              <p className="mt-1 text-sm text-gray-400">No hay atendientes disponibles en esta sucursal.</p>
            ) : (
              <select
                value={barberoId}
                onChange={(e) => setBarberoId(e.target.value)}
                required
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
              >
                <option value="">Selecciona un atendiente</option>
                {barberos.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre} {b.disponible ? '🟢' : '🔴'}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Fecha</label>
            <input
              type="date"
              value={fecha}
              min={obtenerFechaMinimaHoy()}
              onChange={(e) => setFecha(e.target.value)}
              required
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Hora</label>
            <select
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              required
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
            >
              <option value="">Selecciona una hora</option>
              {horasDisponibles.map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
            <p className="text-[11px] text-gray-400 mt-1">
              Si el horario ya está ocupado, te pediremos elegir otro.
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Notas (opcional)</label>
            <input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Corte degradado"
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
              disabled={guardando || barberos.length === 0}
              className="flex-1 py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
            >
              {guardando ? 'Agendando...' : 'Confirmar cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}