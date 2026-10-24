import { useEffect, useMemo, useState } from 'react';
import { usuariosService } from '../../services/usuariosService';
import { sucursalesService } from '../../services/sucursalesService';
import { rolesService } from '../../services/rolesService';
import { useAuth } from '../../context/AuthContext';
import { MODULOS_SISTEMA } from '../../config/modulosSistema';
import Modal from '../shared/Modal';
import ConfirmModal from '../shared/ConfirmModal';
import AlertaModal from '../shared/AlertaModal';

const formularioVacio = {
  nombre: '', telefono: '', usuario_login: '', password: '', rol_clave: '', sucursal_id: ''
};

// Roles que operan sobre TODAS las sucursales (no se les pide elegir una).
const ROLES_SIN_SUCURSAL_FIJA = ['admin'];

export default function Personal() {
  const { usuario, tienePermiso } = useAuth();
  const esAdminGlobal = usuario?.rol === 'adminglobal' || usuario?.permisos?._total === true;
  const esGerente = usuario?.rol === 'gerente';

  const [empleados, setEmpleados] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [roles, setRoles] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(formularioVacio);
  const [permisosForm, setPermisosForm] = useState({});
  const [guardando, setGuardando] = useState(false);

  const [confirmacion, setConfirmacion] = useState(null);
  const [alerta, setAlerta] = useState({ visible: false, mensaje: '', tipo: 'error' });

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const [empleadosData, sucursalesData, rolesData] = await Promise.all([
        usuariosService.listar(),
        sucursalesService.listar(),
        rolesService.listar(),
      ]);
      setEmpleados(empleadosData);
      setSucursales(sucursalesData);
      setRoles(rolesData);
    } catch {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudo cargar la información del personal' });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargarDatos(); }, []);

  // Roles que el usuario logueado puede asignar: solo los de nivel
  // ESTRICTAMENTE mayor (menos autoridad) al suyo. adminglobal ve todos.
  const rolesAsignables = useMemo(() => {
    if (esAdminGlobal) return roles;
    return roles.filter((r) => r.nivel_jerarquico > usuario.nivel_jerarquico);
  }, [roles, usuario, esAdminGlobal]);

  // Sucursales que puede elegir: admin/adminglobal ven todas,
  // gerente queda forzado a la suya (ni siquiera se muestra el selector).
  const sucursalesDisponibles = useMemo(() => {
    if (esAdminGlobal || usuario?.rol === 'admin') return sucursales;
    return sucursales.filter((s) => s.id === usuario.sucursal_id);
  }, [sucursales, usuario, esAdminGlobal]);

  // ¿El rol elegido en el formulario opera sobre todas las sucursales?
  const rolSeleccionadoSinSucursalFija = ROLES_SIN_SUCURSAL_FIJA.includes(form.rol_clave)
    || (editando && ROLES_SIN_SUCURSAL_FIJA.includes(editando.rol_clave));

  const abrirNuevo = () => {
    setEditando(null);
    setForm({
      ...formularioVacio,
      sucursal_id: esGerente ? usuario.sucursal_id : ''
    });
    setPermisosForm({});
    setModalAbierto(true);
  };

  const abrirEditar = (empleado) => {
    setEditando(empleado);
    setForm({
      nombre: empleado.nombre,
      telefono: empleado.telefono,
      usuario_login: empleado.usuario_login || '',
      password: '',
      rol_clave: empleado.rol_clave,
      sucursal_id: empleado.sucursal_id || ''
    });
    setPermisosForm(empleado.permisos || {});
    setModalAbierto(true);
  };

  const togglePermiso = (clave) => {
    // Candado extra en UI: no se puede ni siquiera marcar un permiso
    // que el propio usuario logueado no posee (el backend lo rechazaría
    // de todas formas, pero así evitamos confusión al usuario).
    if (!esAdminGlobal && !tienePermiso(clave)) return;
    setPermisosForm((prev) => ({ ...prev, [clave]: !prev[clave] }));
  };

  const guardar = async (e) => {
    e.preventDefault();

    const requiereSucursal = !rolSeleccionadoSinSucursalFija;

    if (!form.nombre.trim() || (requiereSucursal && !form.sucursal_id)) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'Nombre y sucursal son obligatorios' });
      return;
    }

    if (!editando && (!form.telefono.trim() || form.telefono.trim().length < 10 || !form.password || !form.rol_clave)) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'Teléfono (10 dígitos), contraseña y rol son obligatorios' });
      return;
    }

    setGuardando(true);
    try {
      if (editando) {
        await usuariosService.actualizar(editando.id, {
          nombre: form.nombre,
          usuario_login: form.usuario_login,
          sucursal_id: requiereSucursal ? form.sucursal_id : null,
          permisos: permisosForm
        });
      } else {
        await usuariosService.crear({
          ...form,
          sucursal_id: requiereSucursal ? form.sucursal_id : null,
          permisos: permisosForm
        });
      }
      setModalAbierto(false);
      cargarDatos();
      setAlerta({ visible: true, tipo: 'exito', mensaje: `Empleado ${editando ? 'actualizado' : 'registrado'} correctamente` });
    } catch (err) {
      setAlerta({ visible: true, tipo: 'error', mensaje: err.response?.data?.error || 'Error al guardar el empleado' });
    } finally {
      setGuardando(false);
    }
  };

  const confirmarCambioEstado = (empleado) => {
    setConfirmacion({
      empleado,
      mensaje: `¿Deseas ${empleado.activo ? 'desactivar' : 'activar'} a "${empleado.nombre}"?`
    });
  };

  const ejecutarCambioEstado = async () => {
    if (!confirmacion) return;
    setGuardando(true);
    try {
      await usuariosService.cambiarEstado(confirmacion.empleado.id, !confirmacion.empleado.activo);
      setConfirmacion(null);
      cargarDatos();
    } catch (err) {
      setAlerta({ visible: true, tipo: 'error', mensaje: err.response?.data?.error || 'No se pudo actualizar el estado' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Personal</h1>
          <p className="text-sm text-gray-500 mt-0.5">Gestiona a tus empleados, roles y permisos</p>
        </div>
        <button
          onClick={abrirNuevo}
          disabled={sucursales.length === 0 || rolesAsignables.length === 0}
          className="px-4 py-2.5 rounded-xl bg-primario text-white text-sm font-semibold active:scale-95 transition-transform disabled:opacity-40"
        >
          + Nuevo
        </button>
      </div>

      {sucursales.length === 0 && !cargando && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 text-sm rounded-xl p-4 mb-6">
          Primero debes crear al menos una sucursal para poder registrar personal.
        </div>
      )}

      {rolesAsignables.length === 0 && !cargando && sucursales.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 text-sm rounded-xl p-4 mb-6">
          Tu rol actual no tiene autoridad para crear nuevos empleados.
        </div>
      )}

      {cargando ? (
        <p className="text-gray-400 text-sm">Cargando personal...</p>
      ) : empleados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-400">
          Aún no hay empleados registrados.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          {empleados.map((emp) => {
            const puedeGestionar = esAdminGlobal || usuario.nivel_jerarquico < emp.nivel_jerarquico;
            return (
              <div key={emp.id} className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-50 last:border-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primario text-secundario flex items-center justify-center font-bold text-sm flex-shrink-0">
                    {emp.nombre.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{emp.nombre}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {emp.telefono} · <span className="capitalize">{emp.rol_nombre}</span> · {emp.sucursal_nombre || 'Todas las sucursales'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`hidden sm:inline text-xs font-semibold px-2.5 py-1 rounded-full ${emp.activo ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                    {emp.activo ? 'Activo' : 'Inactivo'}
                  </span>
                  {puedeGestionar ? (
                    <>
                      <button onClick={() => abrirEditar(emp)} className="text-xs font-semibold text-gray-500 px-3 py-1.5 rounded-lg border border-gray-200 active:scale-95 transition-transform">
                        Editar
                      </button>
                      <button onClick={() => confirmarCambioEstado(emp)} className="text-xs font-semibold text-gray-500 px-3 py-1.5 rounded-lg border border-gray-200 active:scale-95 transition-transform">
                        {emp.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-gray-300 italic px-2">Sin autoridad</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal visible={modalAbierto} titulo={editando ? 'Editar empleado' : 'Nuevo empleado'} onClose={() => setModalAbierto(false)}>
        <form onSubmit={guardar} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Nombre completo</label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              placeholder="Ej. Carlos Pérez"
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Teléfono {editando && '(no editable)'}</label>
            <input
              type="text"
              value={form.telefono}
              disabled={!!editando}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              placeholder="Ej. 6721111111"
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all disabled:opacity-50"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Usuario de acceso (opcional)</label>
            <input
              type="text"
              value={form.usuario_login}
              onChange={(e) => setForm({ ...form, usuario_login: e.target.value })}
              placeholder="Ej. carlosp"
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
            />
          </div>

          {!editando && (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Contraseña</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Mínimo 6 caracteres"
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
              />
            </div>
          )}

          {!editando && (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Rol</label>
              <select
                value={form.rol_clave}
                onChange={(e) => setForm({ ...form, rol_clave: e.target.value, sucursal_id: ROLES_SIN_SUCURSAL_FIJA.includes(e.target.value) ? '' : form.sucursal_id })}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
              >
                <option value="">Selecciona un rol</option>
                {rolesAsignables.map((r) => (
                  <option key={r.clave} value={r.clave}>{r.nombre}</option>
                ))}
              </select>
            </div>
          )}

          {/* Sucursal: oculta por completo si el rol opera sobre todas (ej. admin) */}
          {rolSeleccionadoSinSucursalFija ? (
            <div className="bg-blue-50 border border-blue-100 text-blue-600 text-sm rounded-xl p-3.5">
              🌐 Este rol tiene acceso a <strong>todas las sucursales</strong> de la marca.
            </div>
          ) : (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">
                Sucursal {esGerente && '(tu sucursal asignada)'}
              </label>
              {esGerente ? (
                <input
                  type="text"
                  disabled
                  value={sucursales.find((s) => s.id === usuario.sucursal_id)?.nombre || ''}
                  className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-100 text-gray-500"
                />
              ) : (
                <select
                  value={form.sucursal_id}
                  onChange={(e) => setForm({ ...form, sucursal_id: e.target.value })}
                  className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
                >
                  <option value="">Selecciona una sucursal</option>
                  {sucursalesDisponibles.map((s) => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Permisos de módulos — checkboxes dinámicos, cero cambios de backend al agregar módulos nuevos */}
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1 block mb-2">Permisos de acceso</label>
            <div className="grid grid-cols-2 gap-2">
              {MODULOS_SISTEMA.map((modulo) => {
                const creadorTieneEsePermiso = esAdminGlobal || tienePermiso(modulo.clave);
                const marcado = !!permisosForm[modulo.clave];
                return (
                  <button
                    type="button"
                    key={modulo.clave}
                    onClick={() => togglePermiso(modulo.clave)}
                    disabled={!creadorTieneEsePermiso}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                      marcado
                        ? 'bg-primario text-white border-primario'
                        : 'bg-gray-50 text-gray-500 border-gray-200'
                    } ${!creadorTieneEsePermiso ? 'opacity-30 cursor-not-allowed' : 'active:scale-95'}`}
                  >
                    <span>{modulo.icono}</span>
                    <span className="truncate">{modulo.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-gray-400 mt-2">
              Solo puedes otorgar permisos que tú mismo tienes habilitados.
            </p>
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