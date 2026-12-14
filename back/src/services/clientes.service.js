const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const SALT_ROUNDS = 10;

// Cruce de unicidad de teléfono contra la tabla de EMPLEADOS (usuarios).
// Ahora acotado por empresa: dos empresas distintas SÍ pueden tener cada
// una un empleado/cliente con el mismo teléfono (son negocios distintos).
async function telefonoExisteEnUsuarios(telefono, empresa_id) {
  const { rows } = await pool.query(
    'SELECT id FROM usuarios WHERE telefono = $1 AND empresa_id = $2',
    [telefono, empresa_id]
  );
  return rows.length > 0;
}

async function telefonoExisteEnClientes(telefono, empresa_id) {
  const { rows } = await pool.query(
    'SELECT id FROM clientes WHERE telefono = $1 AND empresa_id = $2',
    [telefono, empresa_id]
  );
  return rows.length > 0;
}

async function registrarCliente({ nombre, telefono, correo, password, fecha_nacimiento, empresa_id }) {
  if (!nombre || !telefono || !password || !correo) {
    const error = new Error('Nombre, teléfono, correo y contraseña son obligatorios.');
    error.status = 400;
    throw error;
  }
  if (!empresa_id) {
    const error = new Error('No se pudo identificar la empresa del registro.');
    error.status = 400;
    throw error;
  }

  const yaExisteComoEmpleado = await telefonoExisteEnUsuarios(telefono, empresa_id);
  if (yaExisteComoEmpleado) {
    const error = new Error('Este número de teléfono ya está registrado como empleado.');
    error.status = 409;
    throw error;
  }

  const yaExisteComoCliente = await telefonoExisteEnClientes(telefono, empresa_id);
  if (yaExisteComoCliente) {
    const error = new Error('Este número ya está registrado. Intenta iniciar sesión.');
    error.status = 409;
    throw error;
  }

  const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

  const { rows } = await pool.query(
    `INSERT INTO clientes (nombre, telefono, correo, password_hash, fecha_nacimiento, empresa_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, nombre, telefono, correo, fecha_nacimiento, puntos, activo, empresa_id, created_at`,
    [nombre, telefono, correo, password_hash, fecha_nacimiento || null, empresa_id]
  );

  return rows[0];
}

async function obtenerClientePorTelefono(telefono, empresa_id) {
  const { rows } = await pool.query(
    'SELECT * FROM clientes WHERE telefono = $1 AND empresa_id = $2',
    [telefono, empresa_id]
  );
  return rows[0] || null;
}

async function obtenerClientePorId(id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT id, nombre, telefono, correo, fecha_nacimiento, puntos, activo, empresa_id, created_at
     FROM clientes WHERE id = $1 AND empresa_id = $2`,
    [id, empresa_id]
  );
  return rows[0] || null;
}

async function actualizarPerfil(id, empresa_id, { nombre, correo }) {
  const { rows } = await pool.query(
    `UPDATE clientes SET nombre = COALESCE($1, nombre), correo = COALESCE($2, correo)
     WHERE id = $3 AND empresa_id = $4
     RETURNING id, nombre, telefono, correo, fecha_nacimiento, puntos, activo, empresa_id, created_at`,
    [nombre || null, correo || null, id, empresa_id]
  );
  if (rows.length === 0) {
    const error = new Error('Cliente no encontrado.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function cambiarPassword(id, empresa_id, passwordActual, passwordNueva) {
  const { rows } = await pool.query(
    'SELECT password_hash FROM clientes WHERE id = $1 AND empresa_id = $2',
    [id, empresa_id]
  );
  if (rows.length === 0) {
    const error = new Error('Cliente no encontrado.');
    error.status = 404;
    throw error;
  }

  const coincide = await bcrypt.compare(passwordActual, rows[0].password_hash);
  if (!coincide) {
    const error = new Error('La contraseña actual es incorrecta.');
    error.status = 401;
    throw error;
  }

  if (!passwordNueva || passwordNueva.length < 6) {
    const error = new Error('La nueva contraseña debe tener al menos 6 caracteres.');
    error.status = 400;
    throw error;
  }

  const nuevo_hash = await bcrypt.hash(passwordNueva, SALT_ROUNDS);
  await pool.query(
    'UPDATE clientes SET password_hash = $1 WHERE id = $2 AND empresa_id = $3',
    [nuevo_hash, id, empresa_id]
  );
  return true;
}

module.exports = {
  telefonoExisteEnUsuarios,
  telefonoExisteEnClientes,
  registrarCliente,
  obtenerClientePorTelefono,
  obtenerClientePorId,
  actualizarPerfil,
  cambiarPassword,
};