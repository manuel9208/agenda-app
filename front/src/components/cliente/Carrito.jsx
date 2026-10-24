import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCarrito } from '../../context/CarritoContext';
import useSucursalSeleccionada from '../../hooks/useSucursalSeleccionada';
import { crearPedido } from '../../services/pedidosService';
import { obtenerMisCitas } from '../../services/citasService';
import BottomNavCliente from './BottomNavCliente';
import AlertaModal from '../shared/AlertaModal';
import ConfirmModal from '../shared/ConfirmModal';

function formatearFechaHora(fechaIso) {
  const fecha = new Date(fechaIso);
  const fechaTexto = fecha.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const horaTexto = fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  return `${fechaTexto} · ${horaTexto}`;
}

export default function Carrito() {
  const navigate = useNavigate();
  const { items, sucursalId, cambiarCantidad, quitarProducto, vaciarCarrito, totalPrecio } = useCarrito();
  const [sucursalActual] = useSucursalSeleccionada();

  const [proximaCita, setProximaCita] = useState(null);
  const [cargandoCita, setCargandoCita] = useState(true);

  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });

  // El carrito solo puede pertenecer a UNA sucursal. Si el cliente cambió
  // de sucursal desde el Home, el carrito anterior ya no es válido.
  useEffect(() => {
    if (sucursalId && sucursalActual && Number(sucursalId) !== Number(sucursalActual) && items.length > 0) {
      vaciarCarrito();
      setAlerta({
        visible: true,
        tipo: 'info',
        mensaje: 'Cambiaste de sucursal, así que vaciamos tu carrito anterior para evitar mezclar productos de distintas sucursales.',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalActual]);

  useEffect(() => {
    async function cargarCita() {
      try {
        const citas = await obtenerMisCitas();
        const ahora = Date.now();
        const proximas = citas
          .filter((c) => ['pendiente', 'confirmada'].includes(c.estado) && new Date(c.fecha_hora_inicio).getTime() >= ahora)
          .sort((a, b) => new Date(a.fecha_hora_inicio) - new Date(b.fecha_hora_inicio));
        setProximaCita(proximas[0] || null);
      } catch (error) {
        console.error('Error al cargar próxima cita:', error);
      } finally {
        setCargandoCita(false);
      }
    }
    cargarCita();
  }, []);

  async function handleConfirmarPedido() {
    if (items.length === 0 || !sucursalId) return;
    setEnviando(true);
    try {
      await crearPedido({ sucursal_id: sucursalId, items });
      vaciarCarrito();
      setAlerta({ visible: true, tipo: 'exito', mensaje: '¡Tu pedido se registró correctamente! Lo verás en "Mis Pedidos".' });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo registrar tu pedido.' });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-fondo pb-28">
      <header className="px-5 pt-6 pb-4">
        <h1 className="text-xl font-bold text-gray-900">Carrito</h1>
      </header>

      <main className="px-5 space-y-5">

        {!cargandoCita && proximaCita && (
          <button
            onClick={() => navigate('/cliente/citas')}
            className="w-full text-left bg-primario rounded-2xl p-4 shadow-md active:scale-[0.98] transition-transform"
          >
            <p className="text-white/60 text-xs font-medium">Tu próxima cita</p>
            <p className="text-white font-bold mt-1 capitalize">{formatearFechaHora(proximaCita.fecha_hora_inicio)}</p>
            <p className="text-white/80 text-sm mt-0.5">✂️ {proximaCita.servicio_nombre} · {proximaCita.barbero_nombre}</p>
          </button>
        )}

        {items.length === 0 ? (
          <div className="text-center mt-16">
            <p className="text-4xl mb-3">🛒</p>
            <p className="text-gray-400 text-sm">Tu carrito está vacío.</p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {items.map((item) => (
                <div key={item.producto_id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3 flex gap-3">
                  <div className="w-16 h-16 rounded-xl bg-gray-100 flex items-center justify-center overflow-hidden shrink-0">
                    {item.imagen_url ? (
                      <img src={item.imagen_url} alt={item.nombre} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-2xl">🧴</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{item.nombre}</p>
                    <p className="text-sm text-primario font-bold mt-0.5">${item.precio.toFixed(2)}</p>

                    <div className="flex items-center gap-3 mt-2">
                      <button
                        onClick={() => (item.cantidad <= 1 ? quitarProducto(item.producto_id) : cambiarCantidad(item.producto_id, item.cantidad - 1))}
                        className="w-7 h-7 rounded-full bg-gray-100 text-gray-600 font-bold active:scale-90 transition-transform"
                      >
                        −
                      </button>
                      <span className="text-sm font-semibold w-5 text-center">{item.cantidad}</span>
                      <button
                        onClick={() => cambiarCantidad(item.producto_id, item.cantidad + 1)}
                        disabled={item.stock != null && item.cantidad >= item.stock}
                        className="w-7 h-7 rounded-full bg-gray-100 text-gray-600 font-bold active:scale-90 transition-transform disabled:opacity-40"
                      >
                        +
                      </button>

                      <button
                        onClick={() => quitarProducto(item.producto_id)}
                        className="ml-auto text-xs text-red-500 font-semibold"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button onClick={() => setConfirmarVaciar(true)} className="text-xs font-semibold text-gray-400 underline">
              Vaciar carrito
            </button>
          </>
        )}
      </main>

      {items.length > 0 && (
        <div className="fixed bottom-24 left-0 right-0 px-5">
          <div className="max-w-md mx-auto bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">Total</span>
              <span className="text-lg font-bold text-gray-900">${totalPrecio.toFixed(2)}</span>
            </div>
            <button
              onClick={handleConfirmarPedido}
              disabled={enviando}
              className="w-full py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
            >
              {enviando ? 'Enviando...' : 'Confirmar pedido'}
            </button>
          </div>
        </div>
      )}

      <BottomNavCliente />

      <ConfirmModal
        visible={confirmarVaciar}
        titulo="Vaciar carrito"
        mensaje="¿Seguro que quieres quitar todos los productos de tu carrito?"
        onConfirmar={() => { vaciarCarrito(); setConfirmarVaciar(false); }}
        onCancelar={() => setConfirmarVaciar(false)}
      />

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta((prev) => ({ ...prev, visible: false }))}
      />
    </div>
  );
}