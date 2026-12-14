const QRCode = require('qrcode');
const pino = require('pino');
const baileys = require('@whiskeysockets/baileys');
const repo = require('../repositories/whatsapp.repository');
const { usarAuthStatePostgres } = require('../config/baileysAuthDb');
const { normalizarTelefono } = require('../utils/telefonoWhatsapp');
const { emitirAStaffEmpresa } = require('../sockets/index');
const EVENTOS = require('../sockets/eventos');

const makeWASocket = baileys.default || baileys.makeWASocket;
const { DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore, Browsers } = baileys;

const logger = pino({ level: process.env.WHATSAPP_LOG_LEVEL || 'silent' });
const PAUSA_ENTRE_MENSAJES_MS = 1500;
const MAX_REINTENTOS = 8;

// clave_sesion -> instancia en memoria (UNA sola instancia de Render)
const instancias = new Map();
let versionCache = null;

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function crearError(mensaje, status) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function claveSesion(empresaId, sucursalId) {
  return sucursalId ? `empresa_${empresaId}_sucursal_${sucursalId}` : `empresa_${empresaId}`;
}

function nuevaInstancia({ empresaId, sucursalId = null, clave, modo, telefonoVinculacion = null, vinculado = false, numero = null }) {
  return {
    empresaId: Number(empresaId),
    sucursalId: sucursalId ? Number(sucursalId) : null,
    clave,
    modo, // 'qr' | 'codigo' | 'restaurar'
    telefonoVinculacion,
    vinculado,
    numero,
    estado: 'iniciando',
    qrDataUrl: null,
    codigo: null,
    codigoSolicitado: false,
    ultimoError: null,
    reintentos: 0,
    sock: null,
    auth: null,
    cerrandoManual: false,
    timerReconexion: null,
    cola: Promise.resolve(),
    actualizadoEn: new Date(),
  };
}

async function actualizarEstado(inst, cambios) {
  Object.assign(inst, cambios, { actualizadoEn: new Date() });
  try {
    await repo.guardarConexion(inst.empresaId, inst.sucursalId, inst.clave, {
      estado: inst.estado,
      numero: inst.numero,
      vinculado: inst.vinculado,
      ultimoError: inst.ultimoError,
    });
  } catch (error) {
    console.error('[WhatsApp] No se pudo guardar el estado:', error.message);
  }
  try {
    emitirAStaffEmpresa(inst.empresaId, EVENTOS.WHATSAPP_ESTADO, {
      sucursal_id: inst.sucursalId,
      estado: inst.estado,
      numero: inst.numero,
    });
  } catch {
    /* sockets aún no listos */
  }
}

async function obtenerVersion() {
  if (versionCache) return versionCache;
  try {
    const { version } = await fetchLatestBaileysVersion();
    versionCache = version;
  } catch {
    versionCache = undefined;
  }
  return versionCache;
}

async function crearSocket(inst) {
  const auth = await usarAuthStatePostgres({ empresaId: inst.empresaId, sucursalId: inst.sucursalId, claveSesion: inst.clave });
  inst.auth = auth;
  inst.cerrandoManual = false;

  const sock = makeWASocket({
    version: await obtenerVersion(),
    auth: { creds: auth.state.creds, keys: makeCacheableSignalKeyStore(auth.state.keys, logger) },
    logger,
    printQRInTerminal: false,
    browser: Browsers?.ubuntu ? Browsers.ubuntu('Chrome') : ['Ubuntu', 'Chrome', '22.04.4'],
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: false,
  });

  inst.sock = sock;

  sock.ev.on('creds.update', () => {
    auth.saveCreds().catch((e) => console.error(`[WhatsApp] Error guardando creds ${inst.clave}:`, e.message));
  });

  sock.ev.on('connection.update', (update) => {
    manejarConexion(inst, sock, update).catch((e) => console.error(`[WhatsApp] Error en conexión ${inst.clave}:`, e.message));
  });
}

async function manejarConexion(inst, sock, update) {
  if (inst.sock !== sock) return; // evento de un socket viejo
  const { connection, lastDisconnect, qr } = update;

  if (qr) {
    if (inst.modo === 'codigo') {
      if (!inst.codigoSolicitado) {
        inst.codigoSolicitado = true;
        try {
          const codigo = await sock.requestPairingCode(inst.telefonoVinculacion);
          const formateado = codigo?.match(/.{1,4}/g)?.join('-') || codigo;
          await actualizarEstado(inst, { estado: 'esperando_codigo', codigo: formateado, qrDataUrl: null, ultimoError: null });
        } catch (error) {
          console.error(`[WhatsApp] Error al pedir código ${inst.clave}:`, error.message);
          await actualizarEstado(inst, { estado: 'error', ultimoError: 'No se pudo generar el código. Revisa el número e inténtalo de nuevo.' });
        }
      }
    } else if (inst.modo === 'restaurar') {
      // La sesión guardada ya no sirve: no abrimos QR solos, el admin debe re-vincular.
      inst.cerrandoManual = true;
      try { sock.end(undefined); } catch { /* ignore */ }
      await inst.auth.borrarSesion();
      await actualizarEstado(inst, {
        estado: 'desconectado', vinculado: false, numero: null,
        ultimoError: 'La sesión guardada expiró. Vuelve a vincular WhatsApp.',
      });
      instancias.delete(inst.clave);
    } else {
      const qrDataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 320 });
      await actualizarEstado(inst, { estado: 'esperando_qr', qrDataUrl, codigo: null, ultimoError: null });
    }
  }

  if (connection === 'open') {
    const numero = String(sock.user?.id || '').split(':')[0].split('@')[0] || null;
    inst.reintentos = 0;
    await actualizarEstado(inst, {
      estado: 'conectado', numero, vinculado: true,
      qrDataUrl: null, codigo: null, ultimoError: null, modo: 'restaurar',
    });
    return;
  }

  if (connection === 'close') {
    const codigo = lastDisconnect?.error?.output?.statusCode;
    inst.sock = null;
    if (inst.cerrandoManual) return;

    if (codigo === DisconnectReason.loggedOut) {
      await inst.auth?.borrarSesion();
      await actualizarEstado(inst, {
        estado: 'desconectado', vinculado: false, numero: null,
        qrDataUrl: null, codigo: null, ultimoError: 'La sesión se cerró desde el teléfono.',
      });
      instancias.delete(inst.clave);
      return;
    }

    if (codigo === DisconnectReason.connectionReplaced) {
      await actualizarEstado(inst, { estado: 'reemplazado', ultimoError: 'Esta sesión se abrió en otro lugar.' });
      return;
    }

    if (codigo === DisconnectReason.restartRequired) {
      await crearSocket(inst); // normal justo después de escanear/emparejar
      return;
    }

    if (!inst.vinculado) {
      await actualizarEstado(inst, {
        estado: 'expirado', qrDataUrl: null, codigo: null,
        ultimoError: 'Se acabó el tiempo para vincular. Genera un nuevo QR o código.',
      });
      return;
    }

    inst.reintentos += 1;
    if (inst.reintentos > MAX_REINTENTOS) {
      await actualizarEstado(inst, { estado: 'error', ultimoError: 'No se pudo reconectar. Intenta vincular de nuevo.' });
      return;
    }

    const espera = Math.min(5000 * inst.reintentos, 120000);
    await actualizarEstado(inst, { estado: 'reconectando' });
    inst.timerReconexion = setTimeout(() => {
      if (instancias.get(inst.clave) === inst && !inst.cerrandoManual) {
        crearSocket(inst).catch((e) => console.error(`[WhatsApp] Reconexión fallida ${inst.clave}:`, e.message));
      }
    }, espera);
  }
}

async function detenerInstancia(inst) {
  inst.cerrandoManual = true;
  if (inst.timerReconexion) clearTimeout(inst.timerReconexion);
  try { inst.sock?.end(undefined); } catch { /* ignore */ }
  inst.sock = null;
  instancias.delete(inst.clave);
}

function formatearEstado(inst, fila, sucursalId) {
  if (inst) {
    return {
      sucursal_id: inst.sucursalId,
      estado: inst.estado,
      numero: inst.numero,
      qr: inst.estado === 'esperando_qr' ? inst.qrDataUrl : null,
      codigo: inst.estado === 'esperando_codigo' ? inst.codigo : null,
      ultimo_error: inst.ultimoError,
      actualizado_en: inst.actualizadoEn,
    };
  }
  return {
    sucursal_id: sucursalId || null,
    estado: fila?.vinculado ? 'reconectando' : 'desconectado',
    numero: fila?.numero || null,
    qr: null,
    codigo: null,
    ultimo_error: fila?.ultimo_error || null,
    actualizado_en: fila?.actualizado_en || null,
  };
}

// ---------------- API PÚBLICA DEL SERVICIO ----------------

async function iniciarVinculacion({ empresaId, sucursalId = null, modo = 'qr', telefono, lada }) {
  const clave = claveSesion(empresaId, sucursalId);
  const actual = instancias.get(clave);
  if (actual && actual.estado === 'conectado') {
    throw crearError('Este WhatsApp ya está vinculado. Desconéctalo primero si quieres cambiar de número.', 409);
  }
  if (actual) await detenerInstancia(actual);

  let telefonoVinculacion = null;
  if (modo === 'codigo') {
    telefonoVinculacion = normalizarTelefono(telefono, lada);
    if (!telefonoVinculacion) throw crearError('El número para vincular no es válido.', 400);
  }

  await repo.borrarSesionCompleta(empresaId, clave);

  const inst = nuevaInstancia({ empresaId, sucursalId, clave, modo, telefonoVinculacion });
  instancias.set(clave, inst);
  await actualizarEstado(inst, { estado: 'iniciando', numero: null, vinculado: false, ultimoError: null });
  await crearSocket(inst);

  return formatearEstado(inst, null, sucursalId);
}

async function desconectar(empresaId, sucursalId = null) {
  const clave = claveSesion(empresaId, sucursalId);
  const inst = instancias.get(clave);
  if (inst?.sock) {
    inst.cerrandoManual = true;
    try { await inst.sock.logout(); } catch { /* ya estaba cerrada */ }
  }
  if (inst) await detenerInstancia(inst);
  await repo.borrarSesionCompleta(empresaId, clave);
  await repo.guardarConexion(empresaId, sucursalId, clave, { estado: 'desconectado', numero: null, vinculado: false, ultimoError: null });
  try {
    emitirAStaffEmpresa(empresaId, EVENTOS.WHATSAPP_ESTADO, { sucursal_id: sucursalId, estado: 'desconectado', numero: null });
  } catch { /* ignore */ }
  return { sucursal_id: sucursalId, estado: 'desconectado' };
}

async function obtenerEstadoSesion(empresaId, sucursalId = null) {
  const clave = claveSesion(empresaId, sucursalId);
  const inst = instancias.get(clave);
  if (inst) return formatearEstado(inst, null, sucursalId);
  const fila = await repo.obtenerConexion(empresaId, clave);
  return formatearEstado(null, fila, sucursalId);
}

async function listarSesiones(empresaId) {
  const [sucursales, conexiones] = await Promise.all([
    repo.listarSucursalesEmpresa(empresaId),
    repo.listarConexiones(empresaId),
  ]);
  const porClave = new Map(conexiones.map((c) => [c.clave_sesion, c]));
  const alcances = [
    { sucursal_id: null, nombre: 'Toda la empresa' },
    ...sucursales.map((s) => ({ sucursal_id: s.id, nombre: s.nombre })),
  ];
  return alcances.map((a) => {
    const clave = claveSesion(empresaId, a.sucursal_id);
    return { ...formatearEstado(instancias.get(clave), porClave.get(clave), a.sucursal_id), nombre: a.nombre };
  });
}

// Prioridad: número de la sucursal; si no está conectado, el de la empresa.
function seleccionarInstancia(empresaId, sucursalId) {
  if (sucursalId) {
    const deSucursal = instancias.get(claveSesion(empresaId, sucursalId));
    if (deSucursal?.estado === 'conectado' && deSucursal.sock) return deSucursal;
  }
  const deEmpresa = instancias.get(claveSesion(empresaId, null));
  if (deEmpresa?.estado === 'conectado' && deEmpresa.sock) return deEmpresa;
  return null;
}

function hayConexion(empresaId, sucursalId) {
  return !!seleccionarInstancia(empresaId, sucursalId);
}

function empresaTieneConexion(empresaId) {
  for (const inst of instancias.values()) {
    if (inst.empresaId === Number(empresaId) && inst.estado === 'conectado') return true;
  }
  return false;
}

function encolar(inst, tarea) {
  const resultado = inst.cola.then(tarea);
  inst.cola = resultado.catch(() => {}).then(() => esperar(PAUSA_ENTRE_MENSAJES_MS));
  return resultado;
}

// telefono: ya normalizado (ej. 526721234567)
async function enviarMensaje({ empresaId, sucursalId, telefono, texto }) {
  const inst = seleccionarInstancia(empresaId, sucursalId);
  if (!inst) return { ok: false, estado: 'sin_conexion', error: 'No hay un WhatsApp conectado para esta sucursal ni para la empresa.' };

  return encolar(inst, async () => {
    if (!inst.sock || inst.estado !== 'conectado') {
      return { ok: false, estado: 'sin_conexion', error: 'WhatsApp se desconectó antes de enviar.' };
    }
    let jid = `${telefono}@s.whatsapp.net`;
    try {
      const [resultado] = await inst.sock.onWhatsApp(jid);
      if (!resultado?.exists) return { ok: false, estado: 'omitido', error: 'El número no tiene WhatsApp.' };
      jid = resultado.jid;
    } catch {
      /* si la verificación falla, intentamos con el jid armado */
    }
    await inst.sock.sendMessage(jid, { text: texto });
    return { ok: true, estado: 'enviado' };
  }).catch((error) => ({ ok: false, estado: 'fallido', error: error.message }));
}

async function enviarPrueba({ empresaId, sucursalId, telefono, lada }) {
  const numero = normalizarTelefono(telefono, lada);
  if (!numero) return { ok: false, error: 'El número de prueba no es válido.' };
  const empresa = await repo.obtenerEmpresa(empresaId);
  const texto = `✅ Mensaje de prueba de ${empresa?.nombre || 'tu negocio'}.\nLos avisos de citas por WhatsApp están funcionando.`;
  return enviarMensaje({ empresaId, sucursalId, telefono: numero, texto });
}

// Al arrancar: reconecta las sesiones que estaban vinculadas, empresa por empresa.
async function restaurarSesiones() {
  const empresas = await repo.listarEmpresasActivas();
  for (const { id: empresaId } of empresas) {
    let conexiones = [];
    try {
      conexiones = await repo.listarConexiones(empresaId);
    } catch (error) {
      console.error(`[WhatsApp] No se pudieron leer conexiones de empresa ${empresaId}:`, error.message);
      continue;
    }
    for (const c of conexiones.filter((x) => x.vinculado)) {
      if (instancias.has(c.clave_sesion)) continue;
      const inst = nuevaInstancia({
        empresaId, sucursalId: c.sucursal_id, clave: c.clave_sesion,
        modo: 'restaurar', vinculado: true, numero: c.numero,
      });
      instancias.set(c.clave_sesion, inst);
      try {
        await actualizarEstado(inst, { estado: 'reconectando' });
        await crearSocket(inst);
        console.log(`[WhatsApp] Restaurando sesión ${c.clave_sesion}`);
      } catch (error) {
        console.error(`[WhatsApp] Error al restaurar ${c.clave_sesion}:`, error.message);
        await actualizarEstado(inst, { estado: 'error', ultimoError: 'No se pudo restaurar la sesión.' });
      }
      await esperar(1500);
    }
  }
}

module.exports = {
  claveSesion,
  iniciarVinculacion,
  desconectar,
  obtenerEstadoSesion,
  listarSesiones,
  hayConexion,
  empresaTieneConexion,
  enviarMensaje,
  enviarPrueba,
  restaurarSesiones,
};