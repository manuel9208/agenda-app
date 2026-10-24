import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { sucursalesService } from '../../services/sucursalesService';
import { configuracionAsistenciaService } from '../../services/configuracionAsistenciaService';
import { estacionesService } from '../../services/estacionesService';
import Modal from '../shared/Modal';
import AlertaModal from '../shared/AlertaModal';
import ConfirmModal from '../shared/ConfirmModal';

const MODOS_VALIDACION = [
  { valor: 'ninguna', label: 'Sin validación de ubicación' },
  { valor: 'gps', label: 'Solo GPS' },
  { valor: 'ip', label: 'Solo IP fija' },
  { valor: 'ambos', label: 'GPS + IP (ambos deben coincidir)' },
];

const TIPOS_LECTOR = [
  { valor: '5300', label: 'DigitalPersona U.are.U 5300' },
  { valor: 'zk4500', label: 'ZKTeco ZK4500' },
];

export default function Asistencia() {
  const { usuario } = useAuth();
  const esAdminGlobal = usuario?.rol === 'adminglobal' || usuario?.permisos?._total === true;
  const esGerente = usuario?.rol === 'gerente';

  const [sucursales, setSucursales] = useState([]);
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState('');
  const [sucursalActual, setSucursalActual] = useState(null);

  const [config, setConfig] = useState(null);
  const [estaciones, setEstaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [obteniendoUbicacion, setObteniendoUbicacion] = useState(false);

  const [modalEstacionAbierto, setModalEstacionAbierto] = useState(false);
  const [formEstacion, setFormEstacion] = useState({ nombre: '', tipo_lector: '' });
  const [tokenGenerado, setTokenGenerado] = useState(null);

  const [confirmacion, setConfirmacion] = useState(null);
  const [alerta, setAlerta] = useState({ visible: false, mensaje: '', tipo: 'error' });

  // Carga inicial: sucursales disponibles según el rol
  useEffect(() => {
    const cargarSucursales = async () => {
      try {
        const data = await sucursalesService.listar();
        setSucursales(data);

        if (esGerente && usuario.sucursal_id) {
          setSucursalSeleccionada(String(usuario.sucursal_id));
        } else if (data.length > 0) {
          setSucursalSeleccionada(String(data[0].id));
        }
      } catch {
        setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudieron cargar las sucursales' });
      }
    };
    cargarSucursales();
  }, []);

  // Cada vez que cambia la sucursal seleccionada, recargamos su config + estaciones
  useEffect(() => {
    if (!sucursalSeleccionada) return;
    cargarDatosSucursal(sucursalSeleccionada);
  }, [sucursalSeleccionada]);

  const cargarDatosSucursal = async (sucursalId) => {
    setCargando(true);
    try {
      const [configData, estacionesData] = await Promise.all([
        configuracionAsistenciaService.obtener(sucursalId),
        estacionesService.listar(sucursalId),
      ]);
      setConfig(configData);
      setEstaciones(estacionesData);
      setSucursalActual(sucursales.find((s) => s.id === Number(sucursalId)) || null);
    } catch {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudo cargar la configuración de asistencia' });
    } finally {
      setCargando(false);
    }
  };

  const guardarConfig = async () => {
    setGuardando(true);
    try {
      const actualizada = await configuracionAsistenciaService.actualizar(sucursalSeleccionada, config);
      setConfig(actualizada);
      setAlerta({ visible: true, tipo: 'exito', mensaje: 'Configuración de asistencia guardada correctamente' });
    } catch (err) {
      setAlerta({ visible: true, tipo: 'error', mensaje: err.response?.data?.error || 'No se pudo guardar la configuración' });
    } finally {
      setGuardando(false);
    }
  };

  const usarMiUbicacionActual = () => {
    if (!navigator.geolocation) {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'Tu navegador no soporta geolocalización' });
      return;
    }

    setObteniendoUbicacion(true);
    navigator.geolocation.getCurrentPosition(
      async (posicion) => {
        const { latitude, longitude } = posicion.coords;
        try {
          const sucursalActualizada = await sucursalesService.actualizar(sucursalSeleccionada, {
            nombre: sucursalActual.nombre,
            direccion: sucursalActual.direccion,
            telefono: sucursalActual.telefono,
            latitud: latitude,
            longitud: longitude,
          });
          setSucursalActual(sucursalActualizada);
          setSucursales((prev) => prev.map((s) => s.id === sucursalActualizada.id ? sucursalActualizada : s));
          setAlerta({ visible: true, tipo: 'exito', mensaje: 'Ubicación de la sucursal actualizada correctamente' });
        } catch {
          setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudo guardar la ubicación' });
        } finally {
          setObteniendoUbicacion(false);
        }
      },
      () => {
        setObteniendoUbicacion(false);
        setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudo obtener tu ubicación. Revisa los permisos del navegador.' });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const crearEstacion = async (e) => {
    e.preventDefault();
    if (!formEstacion.nombre.trim() || !formEstacion.tipo_lector) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'Nombre y tipo de lector son obligatorios' });
      return;
    }

    setGuardando(true);
    try {
      const nueva = await estacionesService.crear({
        sucursal_id: sucursalSeleccionada,
        nombre: formEstacion.nombre.trim(),
        tipo_lector: formEstacion.tipo_lector,
      });
      setEstaciones((prev) => [nueva, ...prev]);
      setTokenGenerado(nueva);
      setFormEstacion({ nombre: '', tipo_lector: '' });
    } catch (err) {
      setAlerta({ visible: true, tipo: 'error', mensaje: err.response?.data?.error || 'No se pudo crear la estación' });
    } finally {
      setGuardando(false);
    }
  };

  const confirmarCambioEstadoEstacion = (estacion) => {
    setConfirmacion({
      tipo: 'estacion',
      estacion,
      mensaje: `¿Deseas ${estacion.activo ? 'desactivar' : 'activar'} la estación "${estacion.nombre}"?`
    });
  };

  const regenerarToken = (estacion) => {
    setConfirmacion({
      tipo: 'regenerar',
      estacion,
      mensaje: `¿Regenerar el token de "${estacion.nombre}"? El Agente de Checado instalado dejará de funcionar hasta que lo actualices con el nuevo token.`
    });
  };

  const ejecutarConfirmacion = async () => {
    if (!confirmacion) return;
    setGuardando(true);
    try {
      if (confirmacion.tipo === 'estacion') {
        const actualizada = await estacionesService.cambiarEstado(confirmacion.estacion.id, !confirmacion.estacion.activo);
        setEstaciones((prev) => prev.map((e) => e.id === actualizada.id ? { ...e, activo: actualizada.activo } : e));
      } else if (confirmacion.tipo === 'regenerar') {
        const actualizada = await estacionesService.regenerarToken(confirmacion.estacion.id);
        setTokenGenerado(actualizada);
        setEstaciones((prev) => prev.map((e) => e.id === actualizada.id ? { ...e, ...actualizada } : e));
      }
      setConfirmacion(null);
    } catch {
      setAlerta({ visible: true, tipo: 'error', mensaje: 'No se pudo completar la acción' });
    } finally {
      setGuardando(false);
    }
  };

  if (!config) {
    return (
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-6">Asistencia</h1>
        <p className="text-gray-400 text-sm">Cargando configuración...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Asistencia</h1>
          <p className="text-sm text-gray-500 mt-0.5">Checado biométrico, PIN y geolocalización</p>
        </div>

        {(esAdminGlobal || usuario.rol === 'admin') && (
          <select
            value={sucursalSeleccionada}
            onChange={(e) => setSucursalSeleccionada(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-medium"
          >
            {sucursales.map((s) => (
              <option key={s.id} value={s.id}>{s.nombre}</option>
            ))}
          </select>
        )}
      </div>

      {cargando ? (
        <p className="text-gray-400 text-sm">Cargando...</p>
      ) : (
        <div className="space-y-6">

          {/* Ubicación de la sucursal */}
          <section className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="font-bold text-gray-900 mb-1">📍 Ubicación de la sucursal</h2>
            <p className="text-xs text-gray-400 mb-4">Necesaria para validar que el empleado esté checando desde el lugar correcto.</p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 text-sm text-gray-600 bg-gray-50 rounded-xl px-4 py-3">
                {sucursalActual?.latitud && sucursalActual?.longitud ? (
                  <>Lat: <strong>{sucursalActual.latitud}</strong> · Lon: <strong>{sucursalActual.longitud}</strong></>
                ) : (
                  <span className="text-yellow-600">⚠️ Esta sucursal aún no tiene coordenadas configuradas</span>
                )}
              </div>
              <button
                onClick={usarMiUbicacionActual}
                disabled={obteniendoUbicacion}
                className="px-4 py-3 rounded-xl bg-primario text-white text-sm font-semibold active:scale-95 transition-transform disabled:opacity-60 whitespace-nowrap"
              >
                {obteniendoUbicacion ? 'Obteniendo...' : '📡 Usar mi ubicación actual'}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-2">
              Párate físicamente en la sucursal antes de presionar el botón, para capturar la coordenada correcta.
            </p>
          </section>

          {/* Métodos de checado */}
          <section className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="font-bold text-gray-900 mb-1">🖐️ Métodos de checado habilitados</h2>
            <p className="text-xs text-gray-400 mb-4">Activa los que estarán disponibles para los empleados de esta sucursal.</p>

            <div className="space-y-3">
              <ToggleFila
                label="Huella en estación física (5300 / ZK4500)"
                checked={config.metodo_huella_estacion_habilitado}
                onChange={(v) => setConfig({ ...config, metodo_huella_estacion_habilitado: v })}
              />
              <ToggleFila
                label="PIN (requiere equipo vinculado)"
                checked={config.metodo_pin_habilitado}
                onChange={(v) => setConfig({ ...config, metodo_pin_habilitado: v })}
              />
              <ToggleFila
                label="Huella de celular / WebAuthn (requiere equipo vinculado)"
                checked={config.metodo_webauthn_movil_habilitado}
                onChange={(v) => setConfig({ ...config, metodo_webauthn_movil_habilitado: v })}
              />
            </div>
          </section>

          {/* Validación de ubicación */}
          <section className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="font-bold text-gray-900 mb-1">🛰️ Validación de ubicación (estricta)</h2>
            <p className="text-xs text-gray-400 mb-4">Si no se cumple, el checado se rechaza por completo.</p>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-600 ml-1">Modo de validación</label>
                <select
                  value={config.validacion_modo}
                  onChange={(e) => setConfig({ ...config, validacion_modo: e.target.value })}
                  className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
                >
                  {MODOS_VALIDACION.map((m) => (
                    <option key={m.valor} value={m.valor}>{m.label}</option>
                  ))}
                </select>
              </div>

              {(config.validacion_modo === 'gps' || config.validacion_modo === 'ambos') && (
                <div>
                  <label className="text-xs font-semibold text-gray-600 ml-1">Radio permitido (metros)</label>
                  <input
                    type="number"
                    min="1"
                    value={config.radio_metros}
                    onChange={(e) => setConfig({ ...config, radio_metros: Number(e.target.value) })}
                    className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
                  />
                </div>
              )}

              {(config.validacion_modo === 'ip' || config.validacion_modo === 'ambos') && (
                <div>
                  <label className="text-xs font-semibold text-gray-600 ml-1">IP fija de la sucursal</label>
                  <input
                    type="text"
                    value={config.ip_fija_sucursal || ''}
                    onChange={(e) => setConfig({ ...config, ip_fija_sucursal: e.target.value })}
                    placeholder="Ej. 187.190.XX.XX"
                    className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
                  />
                  <p className="text-xs text-gray-400 mt-1">Debe ser una IP pública fija contratada con el proveedor de internet de la sucursal.</p>
                </div>
              )}
            </div>
          </section>

          {/* Margen de salida olvidada */}
          <section className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="font-bold text-gray-900 mb-1">⏱️ Salida olvidada</h2>
            <p className="text-xs text-gray-400 mb-4">
              Si un empleado no marca su salida, se da un margen desde su hora programada
              (respeta automáticamente turnos nocturnos) antes de marcarla para revisión.
            </p>
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Margen de horas</label>
              <input
                type="number"
                min="1"
                value={config.margen_horas_salida_olvidada}
                onChange={(e) => setConfig({ ...config, margen_horas_salida_olvidada: Number(e.target.value) })}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
              />
            </div>
          </section>

          <button
            onClick={guardarConfig}
            disabled={guardando}
            className="w-full py-3.5 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
          >
            {guardando ? 'Guardando...' : 'Guardar configuración'}
          </button>

          {/* Estaciones físicas */}
          <section className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-bold text-gray-900">🖥️ Estaciones físicas de checado</h2>
              <button
                onClick={() => { setTokenGenerado(null); setModalEstacionAbierto(true); }}
                className="text-sm font-semibold text-primario"
              >
                + Agregar
              </button>
            </div>
            <p className="text-xs text-gray-400 mb-4">Lectores 5300/ZK4500 instalados en esta sucursal.</p>

            {estaciones.length === 0 ? (
              <p className="text-sm text-gray-400">No hay estaciones registradas en esta sucursal.</p>
            ) : (
              <div className="space-y-2">
                {estaciones.map((est) => (
                  <div key={est.id} className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-gray-100">
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{est.nombre}</p>
                      <p className="text-xs text-gray-400">{est.tipo_lector === '5300' ? 'DigitalPersona 5300' : 'ZKTeco ZK4500'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${est.activo ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                        {est.activo ? 'Activa' : 'Inactiva'}
                      </span>
                      <button onClick={() => regenerarToken(est)} className="text-xs font-semibold text-gray-500 px-3 py-1.5 rounded-lg border border-gray-200">
                        Token
                      </button>
                      <button onClick={() => confirmarCambioEstadoEstacion(est)} className="text-xs font-semibold text-gray-500 px-3 py-1.5 rounded-lg border border-gray-200">
                        {est.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal crear estación */}
      <Modal visible={modalEstacionAbierto} titulo="Nueva estación de checado" onClose={() => setModalEstacionAbierto(false)}>
        {tokenGenerado ? (
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-xl p-4">
              ✅ Estación creada. Copia este token, lo necesitarás para configurar el Agente de Checado en la PC de esta estación. <strong>No se volverá a mostrar completo.</strong>
            </div>
            <div className="bg-gray-900 text-green-400 text-xs font-mono rounded-xl p-4 break-all select-all">
              {tokenGenerado.token_agente}
            </div>
            <button
              onClick={() => { setModalEstacionAbierto(false); setTokenGenerado(null); }}
              className="w-full py-3 rounded-xl bg-primario text-white font-semibold"
            >
              Entendido
            </button>
          </div>
        ) : (
          <form onSubmit={crearEstacion} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Nombre de la estación</label>
              <input
                type="text"
                value={formEstacion.nombre}
                onChange={(e) => setFormEstacion({ ...formEstacion, nombre: e.target.value })}
                placeholder="Ej. Recepción Principal"
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Tipo de lector</label>
              <select
                value={formEstacion.tipo_lector}
                onChange={(e) => setFormEstacion({ ...formEstacion, tipo_lector: e.target.value })}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all"
              >
                <option value="">Selecciona un lector</option>
                {TIPOS_LECTOR.map((t) => (
                  <option key={t.valor} value={t.valor}>{t.label}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={guardando}
              className="w-full py-3.5 rounded-xl bg-primario text-white font-semibold disabled:opacity-60"
            >
              {guardando ? 'Creando...' : 'Crear estación'}
            </button>
          </form>
        )}
      </Modal>

      <ConfirmModal
        visible={!!confirmacion}
        mensaje={confirmacion?.mensaje}
        cargando={guardando}
        onCancelar={() => setConfirmacion(null)}
        onConfirmar={ejecutarConfirmacion}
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

function ToggleFila({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-gray-700">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`w-12 h-7 rounded-full transition-colors relative flex-shrink-0 ${checked ? 'bg-primario' : 'bg-gray-200'}`}
      >
        <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  );
}