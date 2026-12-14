// Funciones PURAS (sin BD) para fechas de citas por zona horaria.
// Convención: las citas se guardan como "hora local de la sucursal"
// (TIMESTAMP sin zona). Aquí comparamos todo en ese mismo plano local.
// El front tiene una copia espejo en front/src/utils/anticipacionCita.js.

const ZONA_HORARIA_DEFAULT = 'America/Mazatlan';
const ANTICIPACION_CLIENTE_MINUTOS = 90;
const INTERVALO_SLOTS_MINUTOS = 30;
const MINUTO_MS = 60 * 1000;

const REGEX_LOCAL = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const REGEX_CON_ZONA = /(Z|[+-]\d{2}:?\d{2})$/i;

const cacheFormateadores = new Map();

function obtenerFormateador(zona) {
  if (!cacheFormateadores.has(zona)) {
    cacheFormateadores.set(zona, new Intl.DateTimeFormat('en-US', {
      timeZone: zona,
      hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
  }
  return cacheFormateadores.get(zona);
}

function esZonaHorariaValida(zona) {
  if (!zona || typeof zona !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

function resolverZonaHoraria(...candidatas) {
  for (const zona of candidatas) {
    if (esZonaHorariaValida(zona)) return zona;
  }
  return ZONA_HORARIA_DEFAULT;
}

function partesEnZona(fecha, zona) {
  const p = {};
  for (const { type, value } of obtenerFormateador(zona).formatToParts(fecha)) p[type] = value;
  return {
    anio: Number(p.year), mes: Number(p.month), dia: Number(p.day),
    hora: Number(p.hour) % 24, minuto: Number(p.minute), segundo: Number(p.second),
  };
}

function partesAMs(p) {
  return Date.UTC(p.anio, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo || 0);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function msATexto(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

// Acepta 'YYYY-MM-DDTHH:mm[:ss]' (hora local) o ISO con zona/Z (se convierte a la zona dada).
function parsearFechaHoraLocal(valor, zona) {
  if (valor instanceof Date) return isNaN(valor.getTime()) ? null : partesEnZona(valor, zona);
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();

  const m = texto.match(REGEX_LOCAL);
  if (m) {
    const p = {
      anio: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]),
      hora: Number(m[4]), minuto: Number(m[5]), segundo: m[6] ? Number(m[6]) : 0,
    };
    if (p.hora > 23 || p.minuto > 59 || p.segundo > 59) return null;
    const d = new Date(partesAMs(p));
    if (d.getUTCFullYear() !== p.anio || d.getUTCMonth() + 1 !== p.mes || d.getUTCDate() !== p.dia) return null;
    return p;
  }

  if (REGEX_CON_ZONA.test(texto)) {
    const d = new Date(texto);
    return isNaN(d.getTime()) ? null : partesEnZona(d, zona);
  }
  return null;
}

function ahoraLocalMs(zona, ahora = new Date()) {
  return partesAMs(partesEnZona(ahora, zona));
}

function truncarAMinuto(ms) {
  return Math.floor(ms / MINUTO_MS) * MINUTO_MS;
}

function sumarMinutosATexto(texto, minutos) {
  const p = parsearFechaHoraLocal(texto, 'UTC');
  if (!p) return null;
  return msATexto(partesAMs(p) + Number(minutos) * MINUTO_MS);
}

function horaAMinutos(hora) {
  const m = String(hora || '').match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function estaDentroDeHorario(minutosDelDia, apertura, cierre) {
  const a = horaAMinutos(apertura);
  const c = horaAMinutos(cierre);
  if (a === null || c === null || a === c) return true;
  if (a < c) return minutosDelDia >= a && minutosDelDia < c;
  return minutosDelDia >= a || minutosDelDia < c; // horario que cruza medianoche
}

function formatearDuracion(minutos) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (!h) return `${m} minutos`;
  if (!m) return `${h} hora${h > 1 ? 's' : ''}`;
  return `${h} h ${m} min`;
}

// Regla de negocio:
// - Nadie agenda en una fecha/hora pasada (comparación a nivel minuto).
// - Solo el CLIENTE debe respetar la anticipación mínima (1h30) y el horario de la sucursal.
function validarFechaCita({
  fechaHora,
  zonaHoraria,
  esCliente = false,
  horario = null,
  anticipacionMinutos = ANTICIPACION_CLIENTE_MINUTOS,
  ahora = new Date(),
}) {
  const zona = resolverZonaHoraria(zonaHoraria);
  const partes = parsearFechaHoraLocal(fechaHora, zona);
  if (!partes) {
    return { ok: false, codigo: 'FECHA_INVALIDA', mensaje: 'La fecha/hora de la cita no es válida.' };
  }

  const citaMs = partesAMs(partes);
  const ahoraMs = truncarAMinuto(ahoraLocalMs(zona, ahora));

  if (truncarAMinuto(citaMs) < ahoraMs) {
    return { ok: false, codigo: 'FECHA_PASADA', mensaje: 'No se puede agendar en una fecha u hora que ya pasó.' };
  }

  if (esCliente) {
    if (citaMs < ahoraMs + anticipacionMinutos * MINUTO_MS) {
      return {
        ok: false,
        codigo: 'ANTICIPACION',
        mensaje: `Las citas se agendan con al menos ${formatearDuracion(anticipacionMinutos)} de anticipación. Elige un horario más tarde.`,
      };
    }
    if (horario && !estaDentroDeHorario(partes.hora * 60 + partes.minuto, horario.apertura, horario.cierre)) {
      return { ok: false, codigo: 'FUERA_DE_HORARIO', mensaje: 'El horario elegido está fuera del horario de atención de la sucursal.' };
    }
  }

  return { ok: true, zona, partes, texto: msATexto(citaMs), ms: citaMs };
}

function formatearFechaLegible(texto, locale = 'es-MX') {
  const p = parsearFechaHoraLocal(String(texto || ''), 'UTC');
  if (!p) return '';
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date(partesAMs(p)));
}

function formatearHoraLegible(texto, locale = 'es-MX') {
  const p = parsearFechaHoraLocal(String(texto || ''), 'UTC');
  if (!p) return '';
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true })
    .format(new Date(partesAMs(p)));
}

module.exports = {
  ZONA_HORARIA_DEFAULT,
  ANTICIPACION_CLIENTE_MINUTOS,
  INTERVALO_SLOTS_MINUTOS,
  esZonaHorariaValida,
  resolverZonaHoraria,
  partesEnZona,
  parsearFechaHoraLocal,
  ahoraLocalMs,
  msATexto,
  sumarMinutosATexto,
  horaAMinutos,
  estaDentroDeHorario,
  formatearDuracion,
  validarFechaCita,
  formatearFechaLegible,
  formatearHoraLegible,
};