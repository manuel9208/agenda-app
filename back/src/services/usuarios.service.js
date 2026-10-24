const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// SIEMPRE excluye adminglobal de cualquier listado o búsqueda
async function listarEmpleados({ sucursal_id } = {}) {
  const params = [];
  let condicion = `r.clave != 'adminglobal'`;

  if (sucursal_id) {
    params.push(sucursal_id);
    condicion += ` AND u.sucursal_id = $${params.length}`;
  }

  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.telefono, u.usuario_login, u.foto_url,
            u.activo, u.creado_en, u.sucursal_id, u.permisos,
            r.clave AS rol_clave, r.nombre AS rol_nombre, r.nivel_jerarquico,
            s.nombre AS sucursal_nombre
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     LEFT JOIN sucursales s ON s.id = u.sucursal_id
     WHERE ${condicion}
     ORDER BY u.creado_en DESC`,
    params
  );
  return rows;
}

async function obtenerPorId(id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.telefono, u.usuario_login, u.foto_url, u.permisos,
            u.activo, u.sucursal_id, r.clave AS rol_clave, r.nivel_jerarquico
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.id = $1 AND r.clave != 'adminglobal'`,
    [id]
  );
  return rows[0] || null;
}

async function obtenerRolPorClave(rol_clave) {
  const { rows } = await pool.query(
    `SELECT id, clave, nivel_jerarquico FROM roles WHERE clave = $1 AND protegido = FALSE`,
    [rol_clave]
  );
  return rows[0] || null;
}

async function existeTelefono(telefono) {
  const resultUsuarios = await pool.query('SELECT id FROM usuarios WHERE telefono = $1', [telefono]);
  if (resultUsuarios.rows.length > 0) return true;

  const resultClientes = await pool.query('SELECT id FROM clientes WHERE telefono = $1', [telefono]);
  return resultClientes.rows.length > 0;
}

// -----------------------------------------------------------------
// VALIDACIÓN GENÉRICA ANTI-ESCALAMIENTO DE PERMISOS
// El backend NO conoce los nombres de los módulos. Solo compara:
// por cada clave en "true" que se quiera asignar, el creador debe
// tenerla también en "true" (o ser adminglobal / tener _total).
// -----------------------------------------------------------------
function validarPermisosPermitidos(permisosCreador, permisosSolicitados = {}) {
  if (permisosCreador?._total === true) return true; // adminglobal

  for (const clave of Object.keys(permisosSolicitados)) {
    const quiereActivarlo = permisosSolicitados[clave] === true;
    if (quiereActivarlo && permisosCreador?.[clave] !== true) {
      return false;
    }
  }
  return true;
}

// Roles que operan sobre TODAS las sucursales (no quedan atados a una sola).
const ROLES_SIN_SUCURSAL_FIJA = ['admin'];

// -----------------------------------------------------------------
// CREAR EMPLEADO
// -----------------------------------------------------------------
async function crearEmpleado({ nombre, telefono, usuario_login, password, rol_clave, sucursal_id, foto_url, permisos }, creador) {
  // Blindaje: jamás se puede crear un adminglobal desde la API
  if (rol_clave === 'adminglobal') {
    throw new Error('ROL_NO_PERMITIDO');
  }

  const rolObjetivo = await obtenerRolPorClave(rol_clave);
  if (!rolObjetivo) {
    throw new Error('ROL_INVALIDO');
  }

  // Regla de jerarquía: solo se puede crear un rol de nivel ESTRICTAMENTE
  // mayor (menos autoridad) al del creador. adminglobal (_total) se salta esto.
  const esAdminGlobal = creador.rol === 'adminglobal' || creador.permisos?._total === true;
  if (!esAdminGlobal && creador.nivel_jerarquico >= rolObjetivo.nivel_jerarquico) {
    throw new Error('JERARQUIA_INSUFICIENTE');
  }

  // Regla de alcance de sucursal:
  // - "admin" opera sobre TODAS las sucursales -> sucursal_id siempre NULL.
  // - gerente/jefe/barbero quedan atados a UNA sucursal.
  //   Si quien crea no es admin/adminglobal, se fuerza su propia sucursal
  //   (se ignora cualquier valor que intente mandar el frontend).
  let sucursalFinal = sucursal_id || null;

  if (ROLES_SIN_SUCURSAL_FIJA.includes(rol_clave)) {
    sucursalFinal = null;
  } else if (!esAdminGlobal && creador.rol !== 'admin') {
    sucursalFinal = creador.sucursal_id;
  }

  if (!ROLES_SIN_SUCURSAL_FIJA.includes(rol_clave) && !sucursalFinal) {
    throw new Error('SUCURSAL_REQUERIDA');
  }

  // Validación anti-escalamiento de permisos
  const permisosValidados = validarPermisosPermitidos(creador.permisos, permisos || {});
  if (!permisosValidados) {
    throw new Error('PERMISOS_NO_AUTORIZADOS');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const { rows } = await pool.query(
    `INSERT INTO usuarios (nombre, telefono, usuario_login, password_hash, rol_id, sucursal_id, foto_url, permisos)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, nombre, telefono, usuario_login, sucursal_id, foto_url, activo, creado_en, permisos`,
    [nombre, telefono, usuario_login || null, passwordHash, rolObjetivo.id, sucursalFinal, foto_url || null, JSON.stringify(permisos || {})]
  );

  return { ...rows[0], rol_clave };
}

// -----------------------------------------------------------------
// ACTUALIZAR EMPLEADO (datos básicos + permisos, nunca rol ni teléfono)
// -----------------------------------------------------------------
async function actualizarEmpleado(id, { nombre, usuario_login, sucursal_id, foto_url, permisos }, creador) {
  const actual = await obtenerPorId(id);
  if (!actual) return null;

  const esAdminGlobal = creador.rol === 'adminglobal' || creador.permisos?._total === true;

  // No se puede editar a alguien con igual o mayor autoridad que el creador
  if (!esAdminGlobal && creador.nivel_jerarquico >= actual.nivel_jerarquico) {
    throw new Error('JERARQUIA_INSUFICIENTE');
  }

  // Alcance de sucursal:
  // - Si el usuario objetivo es "admin", siempre queda en NULL (todas las sucursales).
  // - Si no es admin/adminglobal quien edita, se fuerza su propia sucursal.
  let sucursalFinal = sucursal_id || actual.sucursal_id;

  if (actual.rol_clave === 'admin') {
    sucursalFinal = null;
  } else if (!esAdminGlobal && creador.rol !== 'admin') {
    sucursalFinal = creador.sucursal_id;
  }

  // Validación anti-escalamiento de permisos (si se están modificando)
  if (permisos) {
    const permisosValidados = validarPermisosPermitidos(creador.permisos, permisos);
    if (!permisosValidados) {
      throw new Error('PERMISOS_NO_AUTORIZADOS');
    }
  }

  const permisosFinales = permisos !== undefined ? permisos : actual.permisos;

  const { rows } = await pool.query(
    `UPDATE usuarios
     SET nombre = $1, usuario_login = $2, sucursal_id = $3, foto_url = COALESCE($4, foto_url), permisos = $5
     WHERE id = $6
     RETURNING id, nombre, telefono, usuario_login, sucursal_id, foto_url, activo, permisos`,
    [nombre, usuario_login || null, sucursalFinal, foto_url || null, JSON.stringify(permisosFinales || {}), id]
  );
  return rows[0];
}

async function cambiarEstado(id, activo, creador) {
  const actual = await obtenerPorId(id);
  if (!actual) return null;

  const esAdminGlobal = creador.rol === 'adminglobal' || creador.permisos?._total === true;
  if (!esAdminGlobal && creador.nivel_jerarquico >= actual.nivel_jerarquico) {
    throw new Error('JERARQUIA_INSUFICIENTE');
  }

  const { rows } = await pool.query(
    `UPDATE usuarios SET activo = $1 WHERE id = $2
     RETURNING id, nombre, telefono, activo`,
    [activo, id]
  );
  return rows[0];
}

async function resetearPassword(id, nuevaPassword, creador) {
  const actual = await obtenerPorId(id);
  if (!actual) return null;

  const esAdminGlobal = creador.rol === 'adminglobal' || creador.permisos?._total === true;
  if (!esAdminGlobal && creador.nivel_jerarquico >= actual.nivel_jerarquico) {
    throw new Error('JERARQUIA_INSUFICIENTE');
  }

  const passwordHash = await bcrypt.hash(nuevaPassword, 10);
  await pool.query('UPDATE usuarios SET password_hash = $1 WHERE id = $2', [passwordHash, id]);
  return true;
}

async function establecerPin(usuario_id, pin, solicitante) {
  // Solo el propio empleado puede establecer/cambiar su PIN, o un
  // admin/gerente con autoridad jerárquica sobre él.
  const actual = await obtenerPorId(usuario_id);
  if (!actual) throw new Error('USUARIO_NO_ENCONTRADO');

  const esElMismo = Number(usuario_id) === Number(solicitante.id);
  const esAdminGlobal = solicitante.rol === 'adminglobal' || solicitante.permisos?._total === true;
  const tieneAutoridad = esAdminGlobal || solicitante.nivel_jerarquico < actual.nivel_jerarquico;

  if (!esElMismo && !tieneAutoridad) {
    throw new Error('JERARQUIA_INSUFICIENTE');
  }

  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('PIN_INVALIDO');
  }

  const pinHash = await bcrypt.hash(pin, 10);
  await pool.query('UPDATE usuarios SET pin_hash = $1 WHERE id = $2', [pinHash, usuario_id]);
  return true;
}

async function validarPin(usuario_id, pin) {
  const { rows } = await pool.query('SELECT pin_hash FROM usuarios WHERE id = $1', [usuario_id]);
  if (rows.length === 0 || !rows[0].pin_hash) return false;
  return bcrypt.compare(pin, rows[0].pin_hash);
}

module.exports = {
  listarEmpleados,
  obtenerPorId,
  existeTelefono,
  crearEmpleado,
  actualizarEmpleado,
  cambiarEstado,
  resetearPassword,
  establecerPin,
  validarPin
};