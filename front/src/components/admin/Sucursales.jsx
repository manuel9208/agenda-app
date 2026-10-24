import { useEffect, useState } from 'react';
import { sucursalesService } from '../../services/sucursalesService';
import { useAuth } from '../../context/AuthContext';
import Modal from '../shared/Modal';
import ConfirmModal from '../shared/ConfirmModal';
import AlertaModal from '../shared/AlertaModal';

const formularioVacio = { nombre: '', direccion: '', telefono: '' };

export default function Sucursales() {
  const { usuario } = useAuth();
  const puedeEditar = usuario?.rol === 'admin' || usuario?.rol === 'adminglobal';

  const [sucursales, setSucursales] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(formularioVacio);
  const [guardando, setGuardando] = useState(false);
  const [confirmacion, setConfirmacion] = useState(null);
  const [alerta, setAlerta] = useState({ visible: false, mensaje: '', tipo: 'error' });

  const cargarSucursales = async () => {
    setCargando(true);
    try {
      const data = await sucursalesService.listar();
      setSucursales(data);
    } catch {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudieron cargar las sucursales' });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargarSucursales(); }, []);

  const abrirNuevo = () => {
    setEditando(null);
    setForm(formularioVacio);
    setModalAbierto(true);
  };

  const abrirEditar = (sucursal) => {
    setEditando(sucursal);
    setForm({ nombre: sucursal.nombre, direccion: sucursal.direccion || '', telefono: sucursal.telefono || '' });
    setModalAbierto(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'El nombre de la sucursal es obligatorio' });
      return;
    }

    setGuardando(true);
    try {
      if (editando) {
        await sucursalesService.actualizar(editando.id, form);
      } else {
        await sucursalesService.crear(form);
      }
      setModalAbierto(false);
      cargarSucursales();
      setAlerta({ visible: true, tipo: 'exito', mensaje: `Sucursal ${editando ? 'actualizada' : 'creada'} correctamente` });
    } catch (err) {
      setAlerta({ visible: true, tipo: 'error', mensaje: err.response?.data?.error || 'Error al guardar la sucursal' });
    } finally {
      setGuardando(false);
    }
  };

  const confirmarCambioEstado = (sucursal) => {
    setConfirmacion({
      sucursal,
      mensaje: `¿Deseas ${sucursal.activo ? 'desactivar' : 'activar'} la sucursal "${sucursal.nombre}"?`
    });
  };

  const ejecutarCambioEstado = async () => {
    if (!confirmacion) return;
    setGuardando(true);
    try {
      await sucursalesService.cambiarEstado(confirmacion.sucursal.id, !confirmacion.sucursal.activo);
      setConfirmacion(null);
      cargarSucursales();
    } catch {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudo actualizar el estado' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Sucursales</h1>
          <p className="text-sm text-gray-500 mt-0.5">Administra las ubicaciones de tu marca</p>
        </div>
        {puedeEditar && (
          <button
            onClick={abrirNuevo}
            className="px-4 py-2.5 rounded-xl bg-primario text-white text-sm font-semibold active:scale-95 transition-transform"
          >
            + Nueva
          </button>
        )}
      </div>

      {cargando ? (
        <p className="text-gray-400 text-sm">Cargando sucursales...</p>
      ) : sucursales.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-400">
          Aún no hay sucursales registradas.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sucursales.map((s) => (
            <div key={s.id} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-gray-900">{s.nombre}</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{s.direccion || 'Sin dirección'}</p>
                  <p className="text-xs text-gray-400">{s.telefono || 'Sin teléfono'}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${s.activo ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                  {s.activo ? 'Activa' : 'Inactiva'}
                </span>
              </div>
              {puedeEditar && (
                <div className="flex gap-2 mt-4">
                  <button onClick={() => abrirEditar(s)} className="flex-1 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 active:scale-95 transition-transform">
                    Editar
                  </button>
                  <button onClick={() => confirmarCambioEstado(s)} className="flex-1 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 active:scale-95 transition-transform">
                    {s.activo ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal visible={modalAbierto} titulo={editando ? 'Editar sucursal' : 'Nueva sucursal'} onClose={() => setModalAbierto(false)}>
        <form onSubmit={guardar} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Nombre</label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              placeholder="Ej. Sucursal Centro"
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Dirección</label>
            <input
              type="text"
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              placeholder="Ej. Av. Principal 123"
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Teléfono</label>
            <input
              type="text"
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              placeholder="Ej. 6721000000"
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
            />
          </div>
          <button
            type="submit"
            disabled={guardando}
            className="w-full py-3.5 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
          >
            {guardando ? 'Guardando...' : 'Guardar'}
          </button>
        </form>
      </Modal>

      <ConfirmModal
        visible={!!confirmacion}
        mensaje={confirmacion?.mensaje}
        cargando={guardando}
        onCancelar={() => setConfirmacion(null)}
        onConfirmar={ejecutarCambioEstado}
      />

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta({ ...alerta, visible: false })}
      />
    </div>
  );
}