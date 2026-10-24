import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SelectorSucursal from './SelectorSucursal';
import TarjetaServicio from './TarjetaServicio';
import TarjetaProducto from './TarjetaProducto';
import AlertaModal from '../shared/AlertaModal';
import BottomNavCliente from './BottomNavCliente';
import ModalAgendarCita from './ModalAgendarCita';
import ModalRequiereSesion from './ModalRequiereSesion';
import { useAuth } from '../../context/AuthContext';
import { useCarrito } from '../../context/CarritoContext';
import useSucursalSeleccionada from '../../hooks/useSucursalSeleccionada';
import { obtenerServiciosPublico, obtenerProductosPublico } from '../../services/catalogoService';

export default function HomePublico() {
  const { usuario } = useAuth();
  const { agregarProducto } = useCarrito();
  const esClienteLogueado = usuario?.tipo === 'cliente';

  const [sucursalId, setSucursalId] = useSucursalSeleccionada();
  const [tab, setTab] = useState('servicios');
  const [servicios, setServicios] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });

  const [servicioParaAgendar, setServicioParaAgendar] = useState(null);
  const [modalSesion, setModalSesion] = useState({ visible: false, mensaje: '' });

  useEffect(() => {
    if (!sucursalId) return;

    async function cargarCatalogo() {
      setCargando(true);
      try {
        const [serviciosData, productosData] = await Promise.all([
          obtenerServiciosPublico(sucursalId),
          obtenerProductosPublico(sucursalId),
        ]);
        setServicios(serviciosData);
        setProductos(productosData);
      } catch (error) {
        console.error('Error al cargar catálogo:', error);
        setAlerta({
          visible: true,
          tipo: 'error',
          mensaje: 'No pudimos cargar el catálogo en este momento. Intenta de nuevo más tarde.',
        });
      } finally {
        setCargando(false);
      }
    }

    cargarCatalogo();
  }, [sucursalId]);

  function handleAgendar(servicio) {
    if (!esClienteLogueado) {
      setModalSesion({ visible: true, mensaje: 'Para agendar este servicio necesitas iniciar sesión o crear una cuenta.' });
      return;
    }
    setServicioParaAgendar(servicio);
  }

  function handleAgregarCarrito(producto) {
    if (!esClienteLogueado) {
      setModalSesion({ visible: true, mensaje: 'Para comprar este producto necesitas iniciar sesión o crear una cuenta.' });
      return;
    }
    agregarProducto(producto, sucursalId);
  }

  function handleExitoAgendar() {
    setServicioParaAgendar(null);
    setAlerta({ visible: true, tipo: 'exito', mensaje: '¡Tu cita se agendó correctamente! La verás en "Mis Citas".' });
  }

  function handleErrorAgendar(mensaje) {
    setAlerta({ visible: true, tipo: 'error', mensaje });
  }

  const listaActual = tab === 'servicios' ? servicios : productos;
  const hayContenido = listaActual.length > 0;

  return (
    <div className={`min-h-screen bg-fondo ${esClienteLogueado ? 'pb-24' : ''}`}>
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-gray-100 px-4 py-3 flex items-center justify-between gap-3">
        <h1 className="font-bold text-lg text-primario tracking-tight whitespace-nowrap">Agenda</h1>

        <div className="flex-1 flex justify-center">
          <SelectorSucursal sucursalId={sucursalId} onCambiar={setSucursalId} />
        </div>

        {!esClienteLogueado && (
          <Link
            to="/login"
            aria-label="Iniciar sesión o registrarse"
            className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-100 text-gray-700 active:scale-95 transition-transform"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path fillRule="evenodd" d="M18.685 19.097A9.723 9.723 0 0021.75 12c0-5.385-4.365-9.75-9.75-9.75S2.25 6.615 2.25 12a9.723 9.723 0 003.065 7.097A9.716 9.716 0 0012 21.75a9.716 9.716 0 006.685-2.653zm-12.54-1.285A7.486 7.486 0 0112 15a7.486 7.486 0 015.855 2.812A8.224 8.224 0 0112 20.25a8.224 8.224 0 01-5.855-2.438zM15.75 9a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" clipRule="evenodd" />
            </svg>
          </Link>
        )}
      </header>

      <div className="px-4 pt-4">
        <div className="flex gap-2 bg-gray-100 p-1 rounded-xl max-w-xs">
          <button
            onClick={() => setTab('servicios')}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${tab === 'servicios' ? 'bg-primario text-white' : 'text-gray-500'}`}
          >
            Servicios
          </button>
          <button
            onClick={() => setTab('productos')}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${tab === 'productos' ? 'bg-primario text-white' : 'text-gray-500'}`}
          >
            Productos
          </button>
        </div>
      </div>

      <main className="px-4 py-5 pb-10">
        {cargando ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-[4/3] bg-gray-100 rounded-2xl animate-pulse" />)}
          </div>
        ) : !sucursalId ? (
          <p className="text-center text-gray-400 text-sm mt-10">Selecciona una sucursal para ver el catálogo.</p>
        ) : !hayContenido ? (
          <p className="text-center text-gray-400 text-sm mt-10">
            Aún no hay {tab === 'servicios' ? 'servicios' : 'productos'} disponibles en esta sucursal.
          </p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {tab === 'servicios'
              ? servicios.map((s) => <TarjetaServicio key={s.id} servicio={s} onAgendar={handleAgendar} />)
              : productos.map((p) => <TarjetaProducto key={p.id} producto={p} onAgregar={handleAgregarCarrito} />)}
          </div>
        )}
      </main>

      {esClienteLogueado && <BottomNavCliente />}

      <ModalAgendarCita
        visible={!!servicioParaAgendar}
        servicio={servicioParaAgendar}
        sucursalId={sucursalId}
        onCerrar={() => setServicioParaAgendar(null)}
        onExito={handleExitoAgendar}
        onError={handleErrorAgendar}
      />

      <ModalRequiereSesion
        visible={modalSesion.visible}
        mensaje={modalSesion.mensaje}
        onCerrar={() => setModalSesion({ visible: false, mensaje: '' })}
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