import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import useSocket from '../../hooks/useSocket';
import { obtenerMisCitas, cambiarEstadoCita, toggleDisponibilidad, reprogramarCita } from '../../services/citasService';
import ModalMoverCita from '../shared/ModalMoverCita';
import { crearBloqueo, obtenerMisBloqueos, eliminarBloqueoService } from '../../services/bloqueosService';
import TarjetaCita from './TarjetaCita';
import TarjetaBloqueo from './TarjetaBloqueo';
import ModalBloqueoAgenda from './ModalBloqueoAgenda';
import AlertaModal from '../shared/AlertaModal';
import ConfirmModal from '../shared/ConfirmModal';

// adminglobal jamás llega aquí (RutaProtegida lo bloquea antes).
const ROLES_CON_TOGGLE_DISPONIBILIDAD = ['barbero', 'jefe', 'gerente', 'admin'];

function obtenerFechaLocal(date = new Date()) {
  const año = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${año}-${mes}-${dia}`;
}

export default function AgendaEmpleado() {
  const { usuario, actualizarUsuarioEnContexto, logout } = useAuth();
  const puedeAlternarDisponibilidad = ROLES_CON_TOGGLE_DISPONIBILIDAD.includes(usuario?.rol);

  const [fecha, setFecha] = useState(obtenerFechaLocal());
  const [citas, setCitas] = useState([]);
  const [bloqueos, setBloqueos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [disponible, setDisponible] = useState(usuario?.disponible ?? true);
  const [guardandoDisponibilidad, setGuardandoDisponibilidad] = useState(false);

  const [modalBloqueoVisible, setModalBloqueoVisible] = useState(false);
  const [creandoBloqueo, setCreandoBloqueo] = useState(false);

  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });
  const [confirmacion, setConfirmacion] = useState({ visible: false, tipo: null, item: null, procesando: false });
  const [mover, setMover] = useState({ visible: false, cita: null, procesando: false });

  const citasRef = useRef(citas);
  citasRef.current = citas;

  const cargarAgenda = useCallback(async () => {
    setCargando(true);
    try {
      const desde = `${fecha}T00:00:00`;
      const hasta = `${fecha}T23:59:59`;
      const [citasData, bloqueosData] = await Promise.all([
        obtenerMisCitas(desde, hasta),
        obtenerMisBloqueos(desde, hasta),
      ]);
      setCitas(citasData);
      setBloqueos(bloqueosData);
    } catch (error) {
      console.error('Error al cargar agenda:', error);
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No pudimos cargar tu agenda. Intenta de nuevo.' });
    } finally {
      setCargando(false);
    }
  }, [fecha]);

  useEffect(() => {
    cargarAgenda();
  }, [cargarAgenda]);

  useSocket({
    'cita:nueva': (citaNueva) => {
      if (citaNueva.barbero_id === usuario?.id) cargarAgenda();
    },
    'cita:actualizada': (citaActualizada) => {
      // Si la pasaron a otro atendiente, desaparece de mi agenda.
      if (citaActualizada.barbero_id !== usuario?.id) {
        setCitas((prev) => prev.filter((c) => c.id !== citaActualizada.id));
        return;
      }
      const previa = citasRef.current.find((c) => c.id === citaActualizada.id);
      if (!previa || previa.fecha_hora_inicio !== citaActualizada.fecha_hora_inicio) {
        cargarAgenda();
        return;
      }
      setCitas((prev) => prev.map((c) => (c.id === citaActualizada.id ? { ...c, ...citaActualizada } : c)));
    },
    'bloqueo:nuevo': (bloqueoNuevo) => {
      if (bloqueoNuevo.usuario_id === usuario?.id) cargarAgenda();
    },
    'bloqueo:eliminado': (bloqueoEliminado) => {
      setBloqueos((prev) => prev.filter((b) => b.id !== bloqueoEliminado.id));
    },
    'barbero:disponibilidad': (data) => {
      if (data.id === usuario?.id) setDisponible(data.disponible);
    },
  });

  async function handleToggleDisponibilidad() {
    setGuardandoDisponibilidad(true);
    try {
      const resultado = await toggleDisponibilidad(!disponible);
      setDisponible(resultado.disponible);
      actualizarUsuarioEnContexto({ disponible: resultado.disponible });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo actualizar tu disponibilidad.' });
    } finally {
      setGuardandoDisponibilidad(false);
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

  async function handleMover(datos) {
    setMover((prev) => ({ ...prev, procesando: true }));
    try {
      await reprogramarCita(mover.cita.id, datos);
      setMover({ visible: false, cita: null, procesando: false });
      cargarAgenda();
      setAlerta({ visible: true, tipo: 'exito', mensaje: 'La cita se movió correctamente.' });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo mover la cita.' });
      setMover((prev) => ({ ...prev, procesando: false }));
    }
  }

  function pedirCancelacionCita(cita) {
    setConfirmacion({ visible: true, tipo: 'cita', item: cita, procesando: false });
  }

  function pedirEliminarBloqueo(bloqueo) {
    setConfirmacion({ visible: true, tipo: 'bloqueo', item: bloqueo, procesando: false });
  }

  async function confirmarAccion() {
    const { tipo, item } = confirmacion;
    setConfirmacion((prev) => ({ ...prev, procesando: true }));
    try {
      if (tipo === 'cita') {
        await cambiarEstadoCita(item.id, 'cancelada');
        setCitas((prev) => prev.map((c) => (c.id === item.id ? { ...c, estado: 'cancelada' } : c)));
      } else {
        await eliminarBloqueoService(item.id);
        setBloqueos((prev) => prev.filter((b) => b.id !== item.id));
      }
      setConfirmacion({ visible: false, tipo: null, item: null, procesando: false });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo completar la acción.' });
      setConfirmacion((prev) => ({ ...prev, procesando: false }));
    }
  }

  async function handleCrearBloqueo(datos) {
    setCreandoBloqueo(true);
    try {
      await crearBloqueo(datos);
      setModalBloqueoVisible(false);
      cargarAgenda();
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo marcar el tiempo ocupado.' });
    } finally {
      setCreandoBloqueo(false);
    }
  }

  function cambiarDia(delta) {
    const actual = new Date(`${fecha}T00:00:00`);
    actual.setDate(actual.getDate() + delta);
    setFecha(obtenerFechaLocal(actual));
  }

  const esHoy = fecha === obtenerFechaLocal();

  const itemsAgenda = [
    ...citas.map((c) => ({ tipo: 'cita', data: c, inicio: c.fecha_hora_inicio })),
    ...bloqueos.map((b) => ({ tipo: 'bloqueo', data: b, inicio: b.fecha_hora_inicio })),
  ].sort((a, b) => new Date(a.inicio) - new Date(b.inicio));

  const mensajeConfirmacion =
    confirmacion.tipo === 'cita'
      ? `¿Seguro que quieres cancelar la cita de ${confirmacion.item?.cliente_nombre || 'este cliente'}?`
      : '¿Seguro que quieres quitar este bloqueo de tiempo ocupado?';

  return (
    <div className="min-h-screen bg-fondo pb-10">
      {/* Header */}
      <header className="px-5 pt-6 pb-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-400">Hola,</p>
          <h1 className="text-xl font-bold text-gray-900">{usuario?.nombre || '...'}</h1>
        </div>
        <button
          onClick={logout}
          className="text-sm font-semibold text-red-500 active:scale-95 transition-transform"
        >
          Cerrar sesión
        </button>
      </header>

      {/* Toggle de disponibilidad */}
      {puedeAlternarDisponibilidad && (
        <div className="px-5 mb-3">
          <button
            onClick={handleToggleDisponibilidad}
            disabled={guardandoDisponibilidad}
            className={`w-full p-4 rounded-2xl flex items-center justify-between shadow-sm border transition-colors ${
              disponible ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className={`w-3 h-3 rounded-full ${disponible ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className={`font-semibold text-sm ${disponible ? 'text-green-700' : 'text-red-700'}`}>
                {disponible ? 'Disponible' : 'Ocupado'}
              </span>
            </div>
            <span className="text-xs text-gray-400">
              {guardandoDisponibilidad ? 'Actualizando...' : 'Toca para cambiar'}
            </span>
          </button>
        </div>
      )}

      {/* Botón de bloqueo manual */}
      <div className="px-5 mb-5">
        <button
          onClick={() => setModalBloqueoVisible(true)}
          className="w-full p-3.5 rounded-2xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 shadow-sm active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
        >
          🔒 Marcar tiempo ocupado
        </button>
      </div>

      {/* Selector de fecha */}
      <div className="px-5 mb-4 flex items-center gap-2">
        <button
          onClick={() => cambiarDia(-1)}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-500 active:scale-95 transition-transform"
        >
          ‹
        </button>

        <input
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          className="flex-1 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 text-center focus:outline-none focus:ring-2 focus:ring-secundario/30"
        />

        <button
          onClick={() => cambiarDia(1)}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-500 active:scale-95 transition-transform"
        >
          ›
        </button>
      </div>

      {!esHoy && (
        <div className="px-5 mb-4">
          <button
            onClick={() => setFecha(obtenerFechaLocal())}
            className="text-xs font-semibold text-primario underline"
          >
            Volver a hoy
          </button>
        </div>
      )}

      {/* Lista combinada: citas + bloqueos */}
      <main className="px-5 space-y-3">
        {cargando ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
          ))
        ) : itemsAgenda.length === 0 ? (
          <p className="text-center text-gray-400 text-sm mt-10">
            No tienes citas ni tiempos ocupados para este día.
          </p>
        ) : (
          itemsAgenda.map((item) =>
            item.tipo === 'cita' ? (
              <TarjetaCita
                key={`cita-${item.data.id}`}
                cita={item.data}
                onConfirmar={handleConfirmar}
                onCompletar={handleCompletar}
                onCancelar={pedirCancelacionCita}
                onMover={(c) => setMover({ visible: true, cita: c, procesando: false })}
              />
            ) : (
              <TarjetaBloqueo
                key={`bloqueo-${item.data.id}`}
                bloqueo={item.data}
                onEliminar={pedirEliminarBloqueo}
              />
            )
          )
        )}
      </main>

      <ModalMoverCita
        visible={mover.visible}
        cita={mover.cita}
        cargando={mover.procesando}
        onCerrar={() => setMover({ visible: false, cita: null, procesando: false })}
        onGuardar={handleMover}
      />

      <ModalBloqueoAgenda
        visible={modalBloqueoVisible}
        onCerrar={() => setModalBloqueoVisible(false)}
        onCrear={handleCrearBloqueo}
        cargando={creandoBloqueo}
      />

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta((prev) => ({ ...prev, visible: false }))}
      />

      <ConfirmModal
        visible={confirmacion.visible}
        titulo={confirmacion.tipo === 'cita' ? 'Cancelar cita' : 'Quitar bloqueo'}
        mensaje={mensajeConfirmacion}
        cargando={confirmacion.procesando}
        onConfirmar={confirmarAccion}
        onCancelar={() => setConfirmacion({ visible: false, tipo: null, item: null, procesando: false })}
      />
    </div>
  );
}