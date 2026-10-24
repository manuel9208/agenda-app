import { useEffect, useState, useCallback } from 'react';
import {
  listarServiciosAdmin, crearServicio, actualizarServicio, eliminarServicio,
  listarProductosAdmin, crearProducto, actualizarProducto, eliminarProducto,
} from '../../services/catalogoService';
import ModalItemCatalogo from './catalogo/ModalItemCatalogo';
import TarjetaItemCatalogo from './catalogo/TarjetaItemCatalogo';
import AlertaModal from '../shared/AlertaModal';
import ConfirmModal from '../shared/ConfirmModal';

export default function Catalogo() {
  const [tab, setTab] = useState('servicio'); // 'servicio' | 'producto'
  const [servicios, setServicios] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [modal, setModal] = useState({ visible: false, item: null });
  const [guardando, setGuardando] = useState(false);

  const [confirmacion, setConfirmacion] = useState({ visible: false, item: null, procesando: false });
  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    try {
      const [s, p] = await Promise.all([listarServiciosAdmin(), listarProductosAdmin()]);
      setServicios(s);
      setProductos(p);
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No pudimos cargar el catálogo.' });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargarTodo(); }, [cargarTodo]);

  const lista = tab === 'servicio' ? servicios : productos;

  async function handleGuardar(payload) {
    setGuardando(true);
    try {
      if (tab === 'servicio') {
        if (modal.item) await actualizarServicio(modal.item.id, payload);
        else await crearServicio(payload);
      } else {
        if (modal.item) await actualizarProducto(modal.item.id, payload);
        else await crearProducto(payload);
      }
      setModal({ visible: false, item: null });
      await cargarTodo();
      setAlerta({ visible: true, tipo: 'exito', mensaje: 'Guardado correctamente.' });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo guardar.' });
    } finally {
      setGuardando(false);
    }
  }

  function pedirEliminar(item) {
    setConfirmacion({ visible: true, item, procesando: false });
  }

  async function confirmarEliminar() {
    const item = confirmacion.item;
    setConfirmacion((prev) => ({ ...prev, procesando: true }));
    try {
      if (tab === 'servicio') await eliminarServicio(item.id);
      else await eliminarProducto(item.id);
      await cargarTodo();
      setConfirmacion({ visible: false, item: null, procesando: false });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudo actualizar el estado.' });
      setConfirmacion((prev) => ({ ...prev, procesando: false }));
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold text-gray-900">Catálogo</h1>
        <button
          onClick={() => setModal({ visible: true, item: null })}
          className="px-4 py-2 rounded-xl bg-primario text-white text-sm font-semibold active:scale-95 transition-transform"
        >
          + Nuevo {tab === 'servicio' ? 'servicio' : 'producto'}
        </button>
      </div>

      <div className="flex gap-2 bg-gray-100 p-1 rounded-xl max-w-xs mb-6">
        <button
          onClick={() => setTab('servicio')}
          className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${tab === 'servicio' ? 'bg-primario text-white' : 'text-gray-500'}`}
        >
          Servicios
        </button>
        <button
          onClick={() => setTab('producto')}
          className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${tab === 'producto' ? 'bg-primario text-white' : 'text-gray-500'}`}
        >
          Productos
        </button>
      </div>

      {cargando ? (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <p className="text-center text-gray-400 text-sm mt-10">
          Aún no has agregado {tab === 'servicio' ? 'servicios' : 'productos'}.
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {lista.map((item) => (
            <TarjetaItemCatalogo
              key={item.id}
              item={item}
              tipo={tab}
              onEditar={(i) => setModal({ visible: true, item: i })}
              onEliminar={pedirEliminar}
            />
          ))}
        </div>
      )}

      <ModalItemCatalogo
        visible={modal.visible}
        tipo={tab}
        item={modal.item}
        onCerrar={() => setModal({ visible: false, item: null })}
        onGuardar={handleGuardar}
        cargando={guardando}
      />

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta((prev) => ({ ...prev, visible: false }))}
      />

      <ConfirmModal
        visible={confirmacion.visible}
        titulo={confirmacion.item?.activo ? 'Desactivar' : 'Activar'}
        mensaje={`¿Seguro que quieres ${confirmacion.item?.activo ? 'desactivar' : 'activar'} "${confirmacion.item?.nombre}"?`}
        cargando={confirmacion.procesando}
        onConfirmar={confirmarEliminar}
        onCancelar={() => setConfirmacion({ visible: false, item: null, procesando: false })}
      />
    </div>
  );
}