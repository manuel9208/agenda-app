const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { validarOrigen } = require('../config/cors');
const EVENTOS = require('./eventos');

let io;

const ROLES_ALCANCE_EMPRESA = ['adminglobal', 'admin'];

// Salas SIEMPRE con prefijo de empresa: nunca se mezclan tenants.
const salas = {
  publico: (e) => `empresa_${e}_publico`,
  staffEmpresa: (e) => `empresa_${e}_staff`,
  sucursal: (e, s) => `empresa_${e}_sucursal_${s}`,
  cliente: (e, c) => `empresa_${e}_cliente_${c}`,
};

const cacheSlugs = new Map();
const TTL_SLUG_MS = 5 * 60 * 1000;

async function resolverEmpresaPorSlug(slug) {
  const cacheado = cacheSlugs.get(slug);
  if (cacheado && Date.now() - cacheado.en < TTL_SLUG_MS) return cacheado.id;
  const { rows } = await pool.query('SELECT id FROM empresas WHERE slug = $1 AND activo = true', [slug]);
  const id = rows[0]?.id || null;
  cacheSlugs.set(slug, { id, en: Date.now() });
  return id;
}

function extraerToken(socket) {
  const auth = socket.handshake.auth || {};
  let token = auth.token || socket.handshake.headers?.authorization || '';
  if (typeof token !== 'string') return null;
  if (token.startsWith('Bearer ')) token = token.slice(7);
  return token.trim() || null;
}

function extraerSlug(socket) {
  const auth = socket.handshake.auth || {};
  const slug = auth.slug || socket.handshake.headers?.['x-empresa-slug'] || '';
  return typeof slug === 'string' ? slug.trim() || null : null;
}

// Autenticación en el handshake:
// - Con token: empresa/sucursal salen del token; si el slug no coincide, se rechaza.
// - Sin token: solo se permite con slug válido y entra a la sala pública.
async function autenticarHandshake(socket, next) {
  try {
    const token = extraerToken(socket);
    const slug = extraerSlug(socket);
    const empresaSlugId = slug ? await resolverEmpresaPorSlug(slug) : null;

    if (slug && !empresaSlugId) return next(new Error('EMPRESA_NO_ENCONTRADA'));

    if (token) {
      let decoded;
      try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
      } catch {
        return next(new Error('SESION_INVALIDA'));
      }
      if (!decoded?.empresa_id) return next(new Error('SESION_INVALIDA'));
      if (empresaSlugId && Number(empresaSlugId) !== Number(decoded.empresa_id)) {
        return next(new Error('EMPRESA_NO_COINCIDE'));
      }
      socket.data.usuario = {
        id: decoded.id,
        tipo: decoded.tipo,
        rol: decoded.rol,
        sucursal_id: decoded.sucursal_id || null,
        empresa_id: Number(decoded.empresa_id),
      };
      socket.data.empresaId = Number(decoded.empresa_id);
      return next();
    }

    if (!empresaSlugId) return next(new Error('EMPRESA_NO_IDENTIFICADA'));
    socket.data.usuario = null;
    socket.data.empresaId = Number(empresaSlugId);
    return next();
  } catch (error) {
    console.error('[Socket] Error en handshake:', error.message);
    return next(new Error('ERROR_SOCKET'));
  }
}

function unirASalas(socket) {
  const u = socket.data.usuario;
  const e = socket.data.empresaId;
  socket.join(salas.publico(e));
  if (!u) return;

  if (u.tipo === 'cliente') {
    socket.join(salas.cliente(e, u.id));
    return;
  }
  if (ROLES_ALCANCE_EMPRESA.includes(u.rol)) socket.join(salas.staffEmpresa(e));
  if (u.sucursal_id) socket.join(salas.sucursal(e, u.sucursal_id));
}

function initSocket(server) {
  const { Server } = require('socket.io');
  io = new Server(server, {
    cors: {
      origin: validarOrigen,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    },
  });

  io.use(autenticarHandshake);

  io.on('connection', (socket) => {
    unirASalas(socket);

    // Compatibilidad: solo admin/adminglobal pueden "escuchar" otra sucursal,
    // y siempre que pertenezca a SU empresa.
    socket.on('unirse_sucursal', async (sucursalId) => {
      try {
        const u = socket.data.usuario;
        if (!u || u.tipo === 'cliente' || !ROLES_ALCANCE_EMPRESA.includes(u.rol)) return;
        const id = Number(sucursalId);
        if (!Number.isInteger(id) || id <= 0) return;
        const { rows } = await pool.query(
          'SELECT id FROM sucursales WHERE id = $1 AND empresa_id = $2',
          [id, socket.data.empresaId]
        );
        if (rows.length > 0) socket.join(salas.sucursal(socket.data.empresaId, id));
      } catch (error) {
        console.error('[Socket] Error en unirse_sucursal:', error.message);
      }
    });
  });

  return io;
}

function getIO() {
  if (!io) throw new Error('Socket.io no ha sido inicializado');
  return io;
}

// ----- Emisores aislados (PROHIBIDO io.emit global) -----

function emitirEventoCita(evento, cita) {
  if (!io || !cita?.empresa_id) return;
  const e = cita.empresa_id;
  const destinos = [salas.staffEmpresa(e)];
  if (cita.sucursal_id) destinos.push(salas.sucursal(e, cita.sucursal_id));
  if (cita.cliente_id) destinos.push(salas.cliente(e, cita.cliente_id));
  io.to(destinos).emit(evento, cita);
}

function emitirDisponibilidad(empresaId, payload) {
  if (!io || !empresaId) return;
  io.to(salas.publico(empresaId)).emit(EVENTOS.BARBERO_DISPONIBILIDAD, payload);
}

function emitirAStaffEmpresa(empresaId, evento, payload) {
  if (!io || !empresaId) return;
  io.to(salas.staffEmpresa(empresaId)).emit(evento, payload);
}

function emitirASucursal(empresaId, sucursalId, evento, payload) {
  if (!io || !empresaId || !sucursalId) return;
  io.to(salas.sucursal(empresaId, sucursalId)).emit(evento, payload);
}

module.exports = {
  initSocket,
  getIO,
  salas,
  emitirEventoCita,
  emitirDisponibilidad,
  emitirAStaffEmpresa,
  emitirASucursal,
};