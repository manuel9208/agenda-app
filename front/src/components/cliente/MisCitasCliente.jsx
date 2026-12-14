import { useEffect, useState, useCallback, useRef } from 'react';
import { obtenerMisCitas, cambiarEstadoCita } from '../../services/citasService';
import useSocket from '../../hooks/useSocket';
import { useAuth } from '../../context/AuthContext';
import BottomNavCliente from './BottomNavCliente';
import AlertaModal from '../shared/AlertaModal';
import ConfirmModal from '../shared/ConfirmModal';

const ESTILOS_ESTADO = {
  pendiente: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  confirmada: 'bg-blue-50 text-blue-700 border-blue-200',
  completada: 'bg-green-50 text-green-700 border-green-200',
  cancelada: 'bg-gray-100 text-gray-400 border-gray-200',
};

const ETIQUETAS_ESTADO = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

function formatearFechaHora(fechaIso) {
  const fecha = new Date(fechaIso);
  const fechaTexto = fecha.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const horaTexto = fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  return `${fechaTexto} · ${horaTexto}`;
}

export default function MisCitasCliente() {
  const { usuario } = useAuth();
  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });
  const [confirmacion, setConfirmacion] = useState({ visible: false, cita: null, procesando: false });

  const citasRef = useRef(citas);
  citasRef.current = citas;

  const cargarCitas = useCallback(async () => {
    setCargando(true);
    try {
      const data = await obtenerMisCitas();
      setCitas(data);
    } catch (error) {
      console.error('Error al cargar mis citas:', error);
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No pudimos cargar tus citas.' });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargarCitas(); }, [cargarCitas]);

  useSocket({
    'cita:actualizada': (citaActualizada) => {
      const previa = citasRef.current.find((c) => c.id === citaActualizada.id);
      if (!previa) return;
      // Si la sucursal la cambió de atendiente, se recarga para mostrar el nombre correcto.
      if (previa.barbero_id !== citaActualizada.barbero_id) {
        cargarCitas();
        return;
      }
      setCitas((prev) => prev.map((c) => (c.id === citaActualizada.id ? { ...c, ...citaActualizada } : c)));
    },
    'cita:nueva': (citaNueva) => {
      if (citaNueva.cliente_id === usuario?.id) cargarCitas();
    },
  });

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

  return (
    <div className="min-h-screen bg-fondo pb-24">
      <header className="px-5 pt-6 pb-4">
        <h1 className="text-xl font-bold text-gray-900">Mis Citas</h1>
      </header>

      <main className="px-5 space-y-3">
        {cargando ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 bg-gray-100 rounded-2xl animate-pulse" />
          ))
        ) : citas.length === 0 ? (
          <p className="text-center text-gray-400 text-sm mt-10">
            Aún no tienes citas agendadas.
          </p>
        ) : (
          citas.map((cita) => {
            const puedeCancelar = cita.estado === 'pendiente' || cita.estado === 'confirmada';
            return (
              <div key={cita.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-gray-900 capitalize">{formatearFechaHora(cita.fecha_hora_inicio)}</p>
                    <p className="text-sm text-gray-700 mt-1">✂️ {cita.servicio_nombre}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Con {cita.barbero_nombre} · {cita.sucursal_nombre}</p>
                  </div>
                  <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${ESTILOS_ESTADO[cita.estado]}`}>
                    {ETIQUETAS_ESTADO[cita.estado]}
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-primario">${Number(cita.servicio_precio).toFixed(2)}</span>
                  {puedeCancelar && (
                    <button
                      onClick={() => pedirCancelacion(cita)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 text-red-500 active:scale-95 transition-transform"
                    >
                      Cancelar cita
                    </button>
                  )}
                </div>
                {puedeCancelar && (
                  <p className="text-[11px] text-gray-400 mt-2">
                    ¿Necesitas cambiar el horario? Comunícate con la sucursal.
                  </p>
                )}
              </div>
            );
          })
        )}
      </main>

      <BottomNavCliente />

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta((prev) => ({ ...prev, visible: false }))}
      />

      <ConfirmModal
        visible={confirmacion.visible}
        titulo="Cancelar cita"
        mensaje="¿Seguro que quieres cancelar esta cita?"
        cargando={confirmacion.procesando}
        onConfirmar={confirmarCancelacion}
        onCancelar={() => setConfirmacion({ visible: false, cita: null, procesando: false })}
      />
    </div>
  );
}