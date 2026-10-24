import { useEffect, useState, useCallback } from 'react';
import { obtenerMisPedidos, cambiarEstadoPedido } from '../../services/pedidosService';
import BottomNavCliente from './BottomNavCliente';
import AlertaModal from '../shared/AlertaModal';
import ConfirmModal from '../shared/ConfirmModal';

const ESTILOS_ESTADO = {
  pendiente: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  entregado: 'bg-green-50 text-green-700 border-green-200',
  cancelado: 'bg-gray-100 text-gray-400 border-gray-200',
};

const ETIQUETAS_ESTADO = {
  pendiente: 'Pendiente',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

function formatearFecha(fechaIso) {
  return new Date(fechaIso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function MisPedidosCliente() {
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });
  const [confirmacion, setConfirmacion] = useState({ visible: false, pedido: null, procesando: false });

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const data = await obtenerMisPedidos();
      setPedidos(data);
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No pudimos cargar tus pedidos.' });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  function pedirCancelacion(pedido) {
    setConfirmacion({ visible: true, pedido, procesando: false });
  }

  async function confirmarCancelacion() {
    const pedido = confirmacion.pedido;
    setConfirmacion((prev) => ({ ...prev, procesando: true }));
    try {
      await cambiarEstadoPedido(pedido.id, 'cancelado');
      setPedidos((prev) => prev.map((p) => (p.id === pedido.id ? { ...p, estado: 'cancelado' } : p)));
      setConfirmacion({ visible: false, pedido: null, procesando: false });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo cancelar el pedido.' });
      setConfirmacion((prev) => ({ ...prev, procesando: false }));
    }
  }

  return (
    <div className="min-h-screen bg-fondo pb-24">
      <header className="px-5 pt-6 pb-4">
        <h1 className="text-xl font-bold text-gray-900">Mis Pedidos</h1>
      </header>

      <main className="px-5 space-y-3">
        {cargando ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-28 bg-gray-100 rounded-2xl animate-pulse" />)
        ) : pedidos.length === 0 ? (
          <p className="text-center text-gray-400 text-sm mt-10">Aún no has hecho ningún pedido.</p>
        ) : (
          pedidos.map((pedido) => (
            <div key={pedido.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-gray-900">{formatearFecha(pedido.created_at)}</p>
                  <p className="text-xs text-gray-400">{pedido.sucursal_nombre}</p>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${ESTILOS_ESTADO[pedido.estado]}`}>
                  {ETIQUETAS_ESTADO[pedido.estado]}
                </span>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100 space-y-1">
                {pedido.detalle?.map((d) => (
                  <div key={d.id} className="flex justify-between text-sm text-gray-600">
                    <span>{d.cantidad}x {d.producto_nombre}</span>
                    <span>${(d.cantidad * d.precio_unitario).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                <span className="text-sm font-bold text-primario">${Number(pedido.total).toFixed(2)}</span>
                {pedido.estado === 'pendiente' && (
                  <button
                    onClick={() => pedirCancelacion(pedido)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 text-red-500 active:scale-95 transition-transform"
                  >
                    Cancelar pedido
                  </button>
                )}
              </div>
            </div>
          ))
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
        titulo="Cancelar pedido"
        mensaje="¿Seguro que quieres cancelar este pedido?"
        cargando={confirmacion.procesando}
        onConfirmar={confirmarCancelacion}
        onCancelar={() => setConfirmacion({ visible: false, pedido: null, procesando: false })}
      />
    </div>
  );
}