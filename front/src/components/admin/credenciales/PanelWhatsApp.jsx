import { useCallback, useEffect, useRef, useState } from 'react';
import {
  listarSesionesWhatsapp,
  obtenerEstadoWhatsapp,
  vincularWhatsapp,
  desconectarWhatsapp,
  enviarPruebaWhatsapp,
} from '../../../services/whatsappService';
import ConfirmModal from '../../shared/ConfirmModal';

const ESTADOS = {
  conectado:        { texto: 'Conectado',             clase: 'bg-green-50 text-green-700 border-green-200' },
  iniciando:        { texto: 'Preparando…',           clase: 'bg-blue-50 text-blue-700 border-blue-200' },
  esperando_qr:     { texto: 'Esperando escaneo',     clase: 'bg-blue-50 text-blue-700 border-blue-200' },
  esperando_codigo: { texto: 'Esperando código',      clase: 'bg-blue-50 text-blue-700 border-blue-200' },
  reconectando:     { texto: 'Reconectando…',         clase: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  reemplazado:      { texto: 'Abierto en otro lugar', clase: 'bg-red-50 text-red-600 border-red-200' },
  expirado:         { texto: 'Tiempo agotado',        clase: 'bg-gray-100 text-gray-500 border-gray-200' },
  error:            { texto: 'Error',                 clase: 'bg-red-50 text-red-600 border-red-200' },
  desconectado:     { texto: 'Sin vincular',          clase: 'bg-gray-100 text-gray-500 border-gray-200' },
};

const ESTADOS_EN_PROCESO = ['iniciando', 'esperando_qr', 'esperando_codigo', 'reconectando'];
const INTERVALO_MS = 3000;

function mensajeError(error, porDefecto) {
  return error?.response?.data?.error || porDefecto;
}

function Spinner() {
  return <div className="w-6 h-6 rounded-full border-2 border-gray-200 border-t-primario animate-spin" />;
}

export default function PanelWhatsApp({ onExito, onError }) {
  // Callbacks en ref: el padre los recrea en cada render y no deben reiniciar efectos.
  const avisosRef = useRef({ onExito, onError });
  avisosRef.current = { onExito, onError };

  const [sesiones, setSesiones] = useState([]);
  const [alcance, setAlcance] = useState('');
  const [sesion, setSesion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [modo, setModo] = useState('qr');
  const [telefonoVincular, setTelefonoVincular] = useState('');
  const [telefonoPrueba, setTelefonoPrueba] = useState('');
  const [confirmarDesconexion, setConfirmarDesconexion] = useState(false);

  const sucursalId = alcance ? Number(alcance) : null;

  const cargarSesiones = useCallback(async () => {
    try {
      setSesiones(await listarSesionesWhatsapp());
    } catch (error) {
      avisosRef.current.onError?.(mensajeError(error, 'No se pudieron cargar los números de WhatsApp.'));
    }
  }, []);

  const refrescarEstado = useCallback(async () => {
    try {
      const s = await obtenerEstadoWhatsapp(sucursalId);
      setSesion(s);
      return s;
    } catch {
      return null;
    }
  }, [sucursalId]);

  useEffect(() => { cargarSesiones(); }, [cargarSesiones]);

  useEffect(() => {
    setCargando(true);
    refrescarEstado().finally(() => setCargando(false));
  }, [refrescarEstado]);

  const estado = sesion?.estado || 'desconectado';
  const enProceso = ESTADOS_EN_PROCESO.includes(estado);

  // Polling solo mientras se espera QR/código/reconexión.
  useEffect(() => {
    if (!enProceso) return undefined;
    const id = setInterval(refrescarEstado, INTERVALO_MS);
    return () => clearInterval(id);
  }, [enProceso, refrescarEstado]);

  useEffect(() => {
    if (estado === 'conectado') cargarSesiones();
  }, [estado, cargarSesiones]);

  async function handleVincular() {
    if (modo === 'codigo' && !telefonoVincular.trim()) {
      avisosRef.current.onError?.('Escribe el número de WhatsApp que vas a vincular.');
      return;
    }
    setProcesando(true);
    try {
      const s = await vincularWhatsapp({ sucursalId, modo, telefono: modo === 'codigo' ? telefonoVincular.trim() : undefined });
      setSesion(s);
    } catch (error) {
      avisosRef.current.onError?.(mensajeError(error, 'No se pudo iniciar la vinculación.'));
    } finally {
      setProcesando(false);
    }
  }

  async function handleDesconectar(mensajeExito) {
    setProcesando(true);
    try {
      await desconectarWhatsapp(sucursalId);
      setConfirmarDesconexion(false);
      await refrescarEstado();
      cargarSesiones();
      if (mensajeExito) avisosRef.current.onExito?.(mensajeExito);
    } catch (error) {
      avisosRef.current.onError?.(mensajeError(error, 'No se pudo desconectar WhatsApp.'));
    } finally {
      setProcesando(false);
    }
  }

  async function handlePrueba() {
    if (!telefonoPrueba.trim()) {
      avisosRef.current.onError?.('Escribe un teléfono para la prueba.');
      return;
    }
    setProcesando(true);
    try {
      const data = await enviarPruebaWhatsapp({ sucursalId, telefono: telefonoPrueba.trim() });
      avisosRef.current.onExito?.(data?.mensaje || 'Mensaje de prueba enviado.');
    } catch (error) {
      avisosRef.current.onError?.(mensajeError(error, 'No se pudo enviar el mensaje de prueba.'));
    } finally {
      setProcesando(false);
    }
  }

  const info = ESTADOS[estado] || ESTADOS.desconectado;
  const inputClase = 'w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30';
  const botonPrimario = 'w-full py-3 rounded-xl bg-primario text-white text-sm font-semibold active:scale-95 transition-transform disabled:opacity-60';
  const botonSecundario = 'w-full py-3 rounded-xl border border-gray-200 text-gray-600 text-sm font-semibold active:scale-95 transition-transform disabled:opacity-60';

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl">💬</span>
          <div>
            <h2 className="text-base font-bold text-gray-900">WhatsApp</h2>
            <p className="text-xs text-gray-400">Avisos de citas · vinculado con QR o código</p>
          </div>
        </div>
        <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${info.clase}`}>
          {info.texto}
        </span>
      </div>

      {sesiones.length > 1 && (
        <div className="mb-4">
          <label className="text-xs font-semibold text-gray-600 ml-1">Número de</label>
          <select
            value={alcance}
            onChange={(e) => setAlcance(e.target.value)}
            disabled={procesando}
            className={`mt-1 ${inputClase}`}
          >
            {sesiones.map((s) => (
              <option key={s.sucursal_id ?? 'empresa'} value={s.sucursal_id ?? ''}>
                {s.nombre} {s.estado === 'conectado' ? '🟢' : '⚪'}
              </option>
            ))}
          </select>
        </div>
      )}

      {cargando ? (
        <div className="h-40 bg-gray-100 rounded-2xl animate-pulse" />
      ) : estado === 'conectado' ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-green-50 border border-green-200">
            <p className="text-sm font-semibold text-green-700">✅ Vinculado</p>
            {sesion?.numero && <p className="text-sm text-green-700 mt-1">+{sesion.numero}</p>}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Enviar mensaje de prueba</label>
            <div className="mt-1 flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                inputMode="numeric"
                value={telefonoPrueba}
                onChange={(e) => setTelefonoPrueba(e.target.value)}
                placeholder="10 dígitos"
                className={inputClase}
              />
              <button onClick={handlePrueba} disabled={procesando} className={`${botonPrimario} sm:w-40`}>
                {procesando ? 'Enviando…' : 'Probar'}
              </button>
            </div>
          </div>

          <button
            onClick={() => setConfirmarDesconexion(true)}
            disabled={procesando}
            className="w-full py-3 rounded-xl border border-red-200 text-red-500 text-sm font-semibold active:scale-95 transition-transform disabled:opacity-60"
          >
            Desconectar WhatsApp
          </button>
        </div>
      ) : estado === 'esperando_qr' && sesion?.qr ? (
        <div className="flex flex-col items-center gap-4">
          <img src={sesion.qr} alt="Código QR de WhatsApp" className="w-64 h-64 max-w-full rounded-xl border border-gray-100" />
          <p className="text-xs text-gray-500 text-center leading-relaxed">
            En el teléfono abre <b>WhatsApp → Dispositivos vinculados → Vincular un dispositivo</b> y escanea este código.
          </p>
          <button onClick={() => handleDesconectar(null)} disabled={procesando} className={botonSecundario}>
            Cancelar
          </button>
        </div>
      ) : estado === 'esperando_codigo' && sesion?.codigo ? (
        <div className="flex flex-col items-center gap-4">
          <p className="text-3xl font-bold tracking-widest text-gray-900 select-all">{sesion.codigo}</p>
          <p className="text-xs text-gray-500 text-center leading-relaxed">
            En el teléfono abre <b>WhatsApp → Dispositivos vinculados → Vincular un dispositivo → Vincular con número de teléfono</b> y escribe este código.
          </p>
          <button onClick={() => handleDesconectar(null)} disabled={procesando} className={botonSecundario}>
            Cancelar
          </button>
        </div>
      ) : enProceso ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <Spinner />
          <p className="text-sm text-gray-500">{estado === 'reconectando' ? 'Reconectando con WhatsApp…' : 'Generando vinculación…'}</p>
          <button onClick={() => handleDesconectar(null)} disabled={procesando} className={botonSecundario}>
            Cancelar
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {sesion?.ultimo_error && (
            <div className="p-3 rounded-xl bg-yellow-50 border border-yellow-200 text-xs text-yellow-700">
              {sesion.ultimo_error}
            </div>
          )}

          <div className="flex gap-2 bg-gray-100 p-1 rounded-xl">
            <button
              onClick={() => setModo('qr')}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${modo === 'qr' ? 'bg-primario text-white' : 'text-gray-500'}`}
            >
              Código QR
            </button>
            <button
              onClick={() => setModo('codigo')}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${modo === 'codigo' ? 'bg-primario text-white' : 'text-gray-500'}`}
            >
              Código de 8 dígitos
            </button>
          </div>

          {modo === 'codigo' && (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Número de WhatsApp a vincular</label>
              <input
                type="tel"
                inputMode="numeric"
                value={telefonoVincular}
                onChange={(e) => setTelefonoVincular(e.target.value)}
                placeholder="10 dígitos"
                className={`mt-1 ${inputClase}`}
              />
            </div>
          )}

          <button onClick={handleVincular} disabled={procesando} className={botonPrimario}>
            {procesando ? 'Iniciando…' : modo === 'qr' ? 'Generar QR' : 'Pedir código'}
          </button>
        </div>
      )}

      <ConfirmModal
        visible={confirmarDesconexion}
        titulo="Desconectar WhatsApp"
        mensaje="Se dejarán de enviar avisos de citas desde este número hasta que lo vuelvas a vincular."
        cargando={procesando}
        onConfirmar={() => handleDesconectar('WhatsApp desconectado.')}
        onCancelar={() => setConfirmarDesconexion(false)}
      />
    </div>
  );
}