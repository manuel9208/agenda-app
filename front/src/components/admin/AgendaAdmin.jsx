import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import useSocket from '../../hooks/useSocket';
import { obtenerAgendaGeneral, obtenerBarberosPorSucursal, cambiarEstadoCita, reprogramarCita } from '../../services/citasService';
import ModalMoverCita from '../shared/ModalMoverCita';
import { obtenerSucursalesPublico } from '../../services/sucursalesPublicoService';
import TarjetaCita from '../empleado/TarjetaCita';
import FiltroMultiSelect from './agenda/FiltroMultiSelect';
import AlertaModal from '../shared/AlertaModal';
import ConfirmModal from '../shared/ConfirmModal';

const RANGOS = [
  { clave: 'hoy', label: 'Hoy' },
  { clave: 'semana', label: 'Semana' },
  { clave: 'mes', label: 'Mes' },
  { clave: 'anio', label: 'Año' },
  { clave: 'personalizado', label: 'Personalizado' },
];

const ROLES_FILTRO = [
  { clave: 'admin', label: 'Admin' },
  { clave: 'gerente', label: 'Gerente' },
  { clave: 'jefe', label: 'Jefe' },
  { clave: 'barbero', label: 'Barbero' },
];

function pad(n) { return String(n).padStart(2, '0'); }
function aFechaLocal(date) { return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }

function inicioSemana(date) {
  const d = new Date(date);
  const dia = d.getDay();
  const diff = dia === 0 ? -6 : 1 - dia;
  d.setDate(d.getDate() + diff);
  return d;
}
function finSemana(date) { const d = inicioSemana(date); d.setDate(d.getDate() + 6); return d; }
function inicioMes(date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
function finMes(date) { return new Date(date.getFullYear(), date.getMonth() + 1, 0); }
function inicioAnio(date) { return new Date(date.getFullYear(), 0, 1); }
function finAnio(date) { return new Date(date.getFullYear(), 11, 31); }

function calcularRango(rango, fechaBase, personalizado) {
  if (rango === 'personalizado') {
    return { desde: `${personalizado.inicio}T00:00:00`, hasta: `${personalizado.fin}T23:59:59`, label: `${personalizado.inicio} a ${personalizado.fin}` };
  }
  if (rango === 'semana') {
    const inicio = inicioSemana(fechaBase); const fin = finSemana(fechaBase);
    return { desde: `${aFechaLocal(inicio)}T00:00:00`, hasta: `${aFechaLocal(fin)}T23:59:59`, label: `${inicio.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} - ${fin.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}` };
  }
  if (rango === 'mes') {
    const inicio = inicioMes(fechaBase); const fin = finMes(fechaBase);
    return { desde: `${aFechaLocal(inicio)}T00:00:00`, hasta: `${aFechaLocal(fin)}T23:59:59`, label: fechaBase.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }) };
  }
  if (rango === 'anio') {
    const inicio = inicioAnio(fechaBase); const fin = finAnio(fechaBase);
    return { desde: `${aFechaLocal(inicio)}T00:00:00`, hasta: `${aFechaLocal(fin)}T23:59:59`, label: `${fechaBase.getFullYear()}` };
  }
  return { desde: `${aFechaLocal(fechaBase)}T00:00:00`, hasta: `${aFechaLocal(fechaBase)}T23:59:59`, label: fechaBase.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) };
}

export default function AgendaAdmin() {
  const { usuario } = useAuth();
  const esGerente = usuario?.rol === 'gerente';

  const [sucursales, setSucursales] = useState([]);
  const [sucursalIdsSeleccionadas, setSucursalIdsSeleccionadas] = useState(
    esGerente && usuario?.sucursal_id ? [usuario.sucursal_id] : []
  );
  const [rolesSeleccionados, setRolesSeleccionados] = useState([]);
  const [atendienteIds, setAtendienteIds] = useState([]);

  const [rango, setRango] = useState('hoy');
  const [fechaBase, setFechaBase] = useState(new Date());
  const [personalizado, setPersonalizado] = useState({ inicio: aFechaLocal(new Date()), fin: aFechaLocal(new Date()) });

  const [barberos, setBarberos] = useState([]);

  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });
  const [confirmacion, setConfirmacion] = useState({ visible: false, cita: null, procesando: false });
  const [mover, setMover] = useState({ visible: false, cita: null, procesando: false });

  const citasRef = useRef(citas);
  citasRef.current = citas;

  useEffect(() => {
    if (esGerente) return;
    obtenerSucursalesPublico().then(setSucursales).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const idsParaBarberos = sucursalIdsSeleccionadas.length > 0
      ? sucursalIdsSeleccionadas
      : (esGerente ? [usuario?.sucursal_id].filter(Boolean) : sucursales.map((s) => s.id));

    if (idsParaBarberos.length === 0) {
      setBarberos([]);
      return;
    }

    Promise.all(idsParaBarberos.map((id) => obtenerBarberosPorSucursal(id)))
      .then((listas) => {
        const mapa = new Map();
        listas.flat().forEach((b) => mapa.set(b.id, b));
        setBarberos(Array.from(mapa.values()));
      })
      .catch(() => setBarberos([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalIdsSeleccionadas, sucursales]);

  const { desde, hasta, label } = calcularRango(rango, fechaBase, personalizado);

  const cargarCitas = useCallback(async () => {
    setCargando(true);
    try {
      const data = await obtenerAgendaGeneral({
        desde, hasta,
        barbero_ids: atendienteIds,
        roles: rolesSeleccionados,
        sucursal_ids: sucursalIdsSeleccionadas,
      });
      setCitas(data);
    } catch (error) {
      console.error('Error al cargar agenda:', error);
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No pudimos cargar la agenda.' });
    } finally {
      setCargando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desde, hasta, atendienteIds, rolesSeleccionados, sucursalIdsSeleccionadas]);

  useEffect(() => { cargarCitas(); }, [cargarCitas]);

  useSocket({
    'cita:nueva': () => cargarCitas(),
    'cita:actualizada': (citaActualizada) => {
      const previa = citasRef.current.find((c) => c.id === citaActualizada.id);
      if (!previa) return;
      // Si se movió (otra hora u otro atendiente) se recarga para traer nombres y orden correctos.
      if (
        previa.barbero_id !== citaActualizada.barbero_id ||
        previa.fecha_hora_inicio !== citaActualizada.fecha_hora_inicio
      ) {
        cargarCitas();
        return;
      }
      setCitas((prev) => prev.map((c) => (c.id === citaActualizada.id ? { ...c, ...citaActualizada } : c)));
    },
  });

  async function handleMover(datos) {
    setMover((prev) => ({ ...prev, procesando: true }));
    try {
      await reprogramarCita(mover.cita.id, datos);
      setMover({ visible: false, cita: null, procesando: false });
      await cargarCitas();
      setAlerta({ visible: true, tipo: 'exito', mensaje: 'La cita se movió correctamente.' });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo mover la cita.' });
      setMover((prev) => ({ ...prev, procesando: false }));
    }
  }

  async function handleConfirmar(cita) {
    try {
      await cambiarEstadoCita(cita.id, 'confirmada');
      setCitas((prev) => prev.map((c) => (c.id === cita.id ? { ...c, estado: 'confirmada' } : c)));
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo confirmar la cita.' });
    }
  }

  async function handleCompletar(cita) {
    try {
      await cambiarEstadoCita(cita.id, 'completada');
      setCitas((prev) => prev.map((c) => (c.id === cita.id ? { ...c, estado: 'completada' } : c)));
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo completar la cita.' });
    }
  }

  function pedirCancelacion(cita) {
    setConfirmacion({ visible: true, cita, procesando: false });
  }

  async function confirmarCancelacion() {
    const cita = confirmacion.cita;
    setConfirmacion((prev) => ({ ...prev, procesando: true }));
    try {
      await cambiarEstadoCita(cita.id, 'cancelada');
      setCitas((prev) => prev.map((c) => (c.id === cita.id ? { ...c, estado: 'cancelada' } : c)));
      setConfirmacion({ visible: false, cita: null, procesando: false });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo cancelar la cita.' });
      setConfirmacion((prev) => ({ ...prev, procesando: false }));
    }
  }

  function cambiarPeriodo(delta) {
    const nueva = new Date(fechaBase);
    if (rango === 'hoy') nueva.setDate(nueva.getDate() + delta);
    else if (rango === 'semana') nueva.setDate(nueva.getDate() + delta * 7);
    else if (rango === 'mes') nueva.setMonth(nueva.getMonth() + delta);
    else if (rango === 'anio') nueva.setFullYear(nueva.getFullYear() + delta);
    setFechaBase(nueva);
  }

  function handleCambiarRango(nuevoRango) {
    setRango(nuevoRango);
    setFechaBase(new Date());
  }

  const opcionesSucursales = sucursales.map((s) => ({ clave: s.id, label: s.nombre }));
  const opcionesBarberos = barberos.map((b) => ({ clave: b.id, label: b.nombre }));

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold text-gray-900">Agenda</h1>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {RANGOS.map((r) => (
          <button
            key={r.clave}
            onClick={() => handleCambiarRango(r.clave)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              rango === r.clave ? 'bg-primario text-white border-primario' : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {rango === 'personalizado' ? (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <input type="date" value={personalizado.inicio} onChange={(e) => setPersonalizado((prev) => ({ ...prev, inicio: e.target.value }))} className="h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm" />
          <span className="text-gray-400 text-sm">a</span>
          <input type="date" value={personalizado.fin} onChange={(e) => setPersonalizado((prev) => ({ ...prev, fin: e.target.value }))} className="h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm" />
        </div>
      ) : (
        <div className="flex items-center gap-2 mb-5 max-w-md">
          <button onClick={() => cambiarPeriodo(-1)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-500 active:scale-95 transition-transform">‹</button>
          <div className="flex-1 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 text-center flex items-center justify-center capitalize">{label}</div>
          <button onClick={() => cambiarPeriodo(1)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-500 active:scale-95 transition-transform">›</button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        {!esGerente && (
          <FiltroMultiSelect
            label="Sucursales"
            todosLabel="Todas las sucursales"
            opciones={opcionesSucursales}
            seleccionados={sucursalIdsSeleccionadas}
            onCambiar={setSucursalIdsSeleccionadas}
          />
        )}

        <FiltroMultiSelect
          label="Atendientes"
          todosLabel="Todos los atendientes"
          opciones={opcionesBarberos}
          seleccionados={atendienteIds}
          onCambiar={setAtendienteIds}
        />

        <FiltroMultiSelect
          label="Roles"
          todosLabel="Todos los roles"
          opciones={ROLES_FILTRO}
          seleccionados={rolesSeleccionados}
          onCambiar={setRolesSeleccionados}
        />
      </div>

      <div className="space-y-3 max-w-2xl">
        {cargando ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />)
        ) : citas.length === 0 ? (
          <p className="text-center text-gray-400 text-sm mt-10">No hay citas programadas para este período con los filtros actuales.</p>
        ) : (
          citas.map((cita) => (
            <TarjetaCita
              key={cita.id}
              cita={cita}
              mostrarAtendiente
              onConfirmar={handleConfirmar}
              onCompletar={handleCompletar}
              onCancelar={pedirCancelacion}
              onMover={(c) => setMover({ visible: true, cita: c, procesando: false })}
            />
          ))
        )}
      </div>

      <ModalMoverCita
        visible={mover.visible}
        cita={mover.cita}
        permitirCambiarAtendiente
        cargando={mover.procesando}
        onCerrar={() => setMover({ visible: false, cita: null, procesando: false })}
        onGuardar={handleMover}
      />

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta((prev) => ({ ...prev, visible: false }))}
      />

      <ConfirmModal
        visible={confirmacion.visible}
        titulo="Cancelar cita"
        mensaje={`¿Seguro que quieres cancelar la cita de ${confirmacion.cita?.cliente_nombre || 'este cliente'}?`}
        cargando={confirmacion.procesando}
        onConfirmar={confirmarCancelacion}
        onCancelar={() => setConfirmacion({ visible: false, cita: null, procesando: false })}
      />
    </div>
  );
}