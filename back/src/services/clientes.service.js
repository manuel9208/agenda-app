const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const SALT_ROUNDS = 10;

// Cruce de unicidad de teléfono contra la tabla de EMPLEADOS (usuarios)
async function telefonoExisteEnUsuarios(telefono) {
  const { rows } = await pool.query('SELECT id FROM usuarios WHERE telefono = $1', [telefono]);
  return rows.length > 0;
}

async function telefonoExisteEnClientes(telefono) {
  const { rows } = await pool.query('SELECT id FROM clientes WHERE telefono = $1', [telefono]);
  return rows.length > 0;
}

async function registrarCliente({ nombre, telefono, correo, password, fecha_nacimiento }) {
  if (!nombre || !telefono || !password || !correo) {
    const error = new Error('Nombre, teléfono, correo y contraseña son obligatorios.');
    error.status = 400;
    throw error;
  }

  const yaExisteComoEmpleado = await telefonoExisteEnUsuarios(telefono);
  if (yaExisteComoEmpleado) {
    const error = new Error('Este número de teléfono ya está registrado como empleado.');
    error.status = 409;
    throw error;
  }

  const yaExisteComoCliente = await telefonoExisteEnClientes(telefono);
  if (yaExisteComoCliente) {
    const error = new Error('Este número ya está registrado. Intenta iniciar sesión.');
    error.status = 409;
    throw error;
  }

  const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

  const { rows } = await pool.query(
    `INSERT INTO clientes (nombre, telefono, correo, password_hash, fecha_nacimiento)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, nombre, telefono, correo, fecha_nacimiento, puntos, activo, created_at`,
    [nombre, telefono, correo, password_hash, fecha_nacimiento || null]
  );

  return rows[0];
}

async function obtenerClientePorTelefono(telefono) {
  const { rows } = await pool.query('SELECT * FROM clientes WHERE telefono = $1', [telefono]);
  return rows[0] || null;
}

async function obtenerClientePorId(id) {
  const { rows } = await pool.query(
    `SELECT id, nombre, telefono, correo, fecha_nacimiento, puntos, activo, created_at
     FROM clientes WHERE id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function actualizarPerfil(id, { nombre, correo }) {
  const { rows } = await pool.query(
    `UPDATE clientes SET nombre = COALESCE($1, nombre), correo = COALESCE($2, correo)
     WHERE id = $3
     RETURNING id, nombre, telefono, correo, fecha_nacimiento, puntos, activo, created_at`,
    [nombre || null, correo || null, id]
  );
  if (rows.length === 0) {
    const error = new Error('Cliente no encontrado.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function cambiarPassword(id, passwordActual, passwordNueva) {
  const { rows } = await pool.query('SELECT password_hash FROM clientes WHERE id = $1', [id]);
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
  await pool.query('UPDATE clientes SET password_hash = $1 WHERE id = $2', [nuevo_hash, id]);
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