const repo = require('../repositories/whatsapp.repository');
const whatsapp = require('./whatsapp.service');
const { normalizarTelefono, enmascararTelefono } = require('../utils/telefonoWhatsapp');
const { formatearFechaLegible, formatearHoraLegible } = require('../calculos/anticipacionCita');

const EVENTOS_CITA = ['creada', 'confirmada', 'cancelada', 'reprogramada', 'recordatorio'];
const DESTINATARIOS = ['cliente', 'barbero'];
const MAX_LARGO_PLANTILLA = 1000;

const VARIABLES_PLANTILLA = [
  { clave: 'cliente', descripcion: 'Nombre del cliente' },
  { clave: 'fecha', descripcion: 'Fecha de la cita (ej. lunes 3 de junio)' },
  { clave: 'hora', descripcion: 'Hora de la cita (ej. 10:30 a.m.)' },
  { clave: 'servicio', descripcion: 'Servicio agendado' },
  { clave: 'barbero', descripcion: 'Quien atiende' },
  { clave: 'sucursal', descripcion: 'Nombre de la sucursal' },
  { clave: 'negocio', descripcion: 'Nombre del negocio' },
  { clave: 'fecha_anterior', descripcion: 'Fecha antes de moverla (solo "movida")' },
  { clave: 'hora_anterior', descripcion: 'Hora antes de moverla (solo "movida")' },
];

const PLANTILLAS_DEFAULT = {
  creada: {
    cliente: 'Hola {cliente} 👋\n\nTu cita en *{negocio}* quedó agendada ✅\n\n📅 {fecha}\n🕒 {hora}\n✂️ {servicio}\n👤 Te atiende: {barbero}\n📍 {sucursal}\n\nSi necesitas cambiarla, avísanos con tiempo.',
    barbero: '📌 *Nueva cita*\n\n👤 {cliente}\n✂️ {servicio}\n📅 {fecha}\n🕒 {hora}\n📍 {sucursal}',
  },
  confirmada: {
    cliente: 'Hola {cliente}, tu cita fue *confirmada* ✅\n\n📅 {fecha} a las {hora}\n✂️ {servicio} con {barbero}\n📍 {sucursal}\n\n¡Te esperamos!',
    barbero: '✅ Cita confirmada\n\n👤 {cliente} · {servicio}\n📅 {fecha} 🕒 {hora}',
  },
  cancelada: {
    cliente: 'Hola {cliente}, tu cita del {fecha} a las {hora} fue *cancelada* ❌\n\nPuedes agendar una nueva cuando gustes.',
    barbero: '❌ Cita cancelada\n\n👤 {cliente} · {servicio}\n📅 {fecha} 🕒 {hora}',
  },
  reprogramada: {
    cliente: 'Hola {cliente}, tu cita fue *movida* 🔄\n\nAntes: {fecha_anterior} a las {hora_anterior}\nAhora: *{fecha} a las {hora}*\n✂️ {servicio} con {barbero}\n📍 {sucursal}',
    barbero: '🔄 Cita movida\n\n👤 {cliente} · {servicio}\nAntes: {fecha_anterior} {hora_anterior}\nAhora: {fecha} {hora}\nAtiende: {barbero}',
  },
  recordatorio: {
    cliente: '⏰ Hola {cliente}, te recordamos tu cita\n\n📅 {fecha}\n🕒 {hora}\n✂️ {servicio} con {barbero}\n📍 {sucursal}\n\n¡Te esperamos!',
    barbero: '⏰ Próxima cita a las {hora}\n\n👤 {cliente} · {servicio}',
  },
};

const CONFIG_DEFAULT = Object.freeze({
  activo: true,
  lada: '52',
  recordatorio_minutos: 30,
  eventos: { creada: true, confirmada: true, cancelada: true, reprogramada: true, recordatorio: true },
  destinatarios: { cliente: true, barbero: true },
  plantillas: PLANTILLAS_DEFAULT,
});

function crearError(mensaje, status) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

// Mezcla "base" con "parcial": lo que venga NULL/vacío se hereda.
function combinarConfig(base, parcial) {
  if (!parcial) return base;
  const r = { ...base };
  for (const campo of ['activo', 'lada', 'recordatorio_minutos']) {
    if (parcial[campo] !== null && parcial[campo] !== undefined) r[campo] = parcial[campo];
  }
  for (const campo of ['eventos', 'destinatarios']) {
    if (parcial[campo] && typeof parcial[campo] === 'object') r[campo] = { ...base[campo], ...parcial[campo] };
  }
  r.plantillas = {};
  for (const evento of EVENTOS_CITA) {
    r.plantillas[evento] = { ...base.plantillas[evento] };
    const p = parcial.plantillas?.[evento];
    if (p) {
      for (const d of DESTINATARIOS) {
        if (typeof p[d] === 'string' && p[d].trim()) r.plantillas[evento][d] = p[d];
      }
    }
  }
  return r;
}

async function obtenerConfigEfectiva(empresaId, sucursalId) {
  const { empresa, sucursal } = await repo.obtenerConfigs(empresaId, sucursalId);
  return combinarConfig(combinarConfig(CONFIG_DEFAULT, empresa), sucursal);
}

function sanitizarBanderas(objeto, permitidas, nombre) {
  if (objeto === null || objeto === undefined) return null;
  if (typeof objeto !== 'object' || Array.isArray(objeto)) throw crearError(`Formato inválido en ${nombre}.`, 400);
  const r = {};
  for (const clave of permitidas) {
    if (typeof objeto[clave] === 'boolean') r[clave] = objeto[clave];
  }
  return Object.keys(r).length ? r : null;
}

function sanitizarPlantillas(objeto) {
  if (objeto === null || objeto === undefined) return null;
  if (typeof objeto !== 'object' || Array.isArray(objeto)) throw crearError('Formato inválido en plantillas.', 400);
  const r = {};
  for (const evento of EVENTOS_CITA) {
    const p = objeto[evento];
    if (!p || typeof p !== 'object') continue;
    for (const d of DESTINATARIOS) {
      if (typeof p[d] !== 'string') continue;
      const texto = p[d].trim();
      if (texto.length > MAX_LARGO_PLANTILLA) throw crearError(`La plantilla "${evento} / ${d}" supera ${MAX_LARGO_PLANTILLA} caracteres.`, 400);
      if (texto) {
        r[evento] = r[evento] || {};
        r[evento][d] = texto;
      }
    }
  }
  return Object.keys(r).length ? r : null;
}

// Valida el body de configuración. null = heredar (sucursal) o usar default (empresa).
function sanitizarConfig(body = {}) {
  const datos = {};

  if (body.activo === null || body.activo === undefined) datos.activo = null;
  else if (typeof body.activo === 'boolean') datos.activo = body.activo;
  else throw crearError('"activo" debe ser verdadero o falso.', 400);

  if (body.lada === null || body.lada === undefined || body.lada === '') datos.lada = null;
  else if (/^\d{1,4}$/.test(String(body.lada))) datos.lada = String(body.lada);
  else throw crearError('La lada debe tener de 1 a 4 dígitos.', 400);

  if (body.recordatorio_minutos === null || body.recordatorio_minutos === undefined || body.recordatorio_minutos === '') {
    datos.recordatorio_minutos = null;
  } else {
    const n = Number(body.recordatorio_minutos);
    if (!Number.isInteger(n) || n < 5 || n > 1440) throw crearError('El recordatorio debe ser entre 5 y 1440 minutos.', 400);
    datos.recordatorio_minutos = n;
  }

  datos.eventos = sanitizarBanderas(body.eventos, EVENTOS_CITA, 'eventos');
  datos.destinatarios = sanitizarBanderas(body.destinatarios, DESTINATARIOS, 'destinatarios');
  datos.plantillas = sanitizarPlantillas(body.plantillas);
  return datos;
}

function compilarPlantilla(texto, variables) {
  return String(texto || '').replace(/\{(\w+)\}/g, (coincidencia, clave) => {
    const valor = variables[clave];
    return valor !== undefined && valor !== null && valor !== '' ? String(valor) : coincidencia;
  });
}

async function enviarYRegistrar({ empresaId, sucursalId, citaId, evento, destinatario, telefonoCrudo, lada, texto }) {
  const telefono = normalizarTelefono(telefonoCrudo, lada);
  if (!telefono) {
    await repo.registrarEnvio({ empresaId, sucursalId, citaId, evento, destinatario, telefono: null, estado: 'omitido', error: 'Sin teléfono válido.' });
    return;
  }
  const resultado = await whatsapp.enviarMensaje({ empresaId, sucursalId, telefono, texto });
  await repo.registrarEnvio({
    empresaId, sucursalId, citaId, evento, destinatario,
    telefono: enmascararTelefono(telefono),
    estado: resultado.estado,
    error: resultado.ok ? null : resultado.error,
  });
}

// NUNCA lanza error: un fallo de WhatsApp jamás debe romper el flujo de citas.
// extra: { inicio_anterior, barbero_anterior_id }
async function notificarEventoCita({ evento, empresaId, citaId, extra = {} }) {
  try {
    if (!EVENTOS_CITA.includes(evento) || !empresaId || !citaId) return;

    const datos = await repo.obtenerDatosCitaNotificacion(empresaId, citaId);
    if (!datos) return;

    const config = await obtenerConfigEfectiva(empresaId, datos.sucursal_id);
    if (!config.activo || !config.eventos[evento]) return;
    if (!whatsapp.hayConexion(empresaId, datos.sucursal_id)) return;

    const variables = {
      cliente: datos.cliente_nombre,
      fecha: formatearFechaLegible(datos.inicio_local),
      hora: formatearHoraLegible(datos.inicio_local),
      servicio: datos.servicio_nombre,
      barbero: datos.barbero_nombre,
      sucursal: datos.sucursal_nombre,
      negocio: datos.empresa_nombre,
      fecha_anterior: extra.inicio_anterior ? formatearFechaLegible(extra.inicio_anterior) : '',
      hora_anterior: extra.inicio_anterior ? formatearHoraLegible(extra.inicio_anterior) : '',
    };

    const envios = [];
    if (config.destinatarios.cliente) {
      envios.push({ destinatario: 'cliente', telefono: datos.cliente_telefono });
    }
    if (config.destinatarios.barbero) {
      envios.push({ destinatario: 'barbero', telefono: datos.barbero_telefono });
      if (extra.barbero_anterior_id && Number(extra.barbero_anterior_id) !== Number(datos.barbero_id)) {
        const anterior = await repo.obtenerUsuarioContacto(empresaId, extra.barbero_anterior_id);
        if (anterior) envios.push({ destinatario: 'barbero', telefono: anterior.telefono });
      }
    }

    const yaEnviados = new Set();
    for (const envio of envios) {
      const clave = String(envio.telefono || '').replace(/\D/g, '');
      if (clave && yaEnviados.has(clave)) continue;
      if (clave) yaEnviados.add(clave);

      const texto = compilarPlantilla(config.plantillas[evento][envio.destinatario], variables).trim();
      if (!texto) continue;

      await enviarYRegistrar({
        empresaId,
        sucursalId: datos.sucursal_id,
        citaId,
        evento,
        destinatario: envio.destinatario,
        telefonoCrudo: envio.telefono,
        lada: config.lada,
        texto,
      });
    }
  } catch (error) {
    console.error(`[WhatsApp] Error notificando "${evento}" de cita ${citaId}:`, error.message);
  }
}

module.exports = {
  EVENTOS_CITA,
  DESTINATARIOS,
  VARIABLES_PLANTILLA,
  CONFIG_DEFAULT,
  combinarConfig,
  obtenerConfigEfectiva,
  sanitizarConfig,
  compilarPlantilla,
  notificarEventoCita,
};