const pool = require('../config/db');

async function listar() {
  const { rows } = await pool.query(
    `SELECT id, nombre, direccion, telefono, activo, creado_en, latitud, longitud
     FROM sucursales ORDER BY creado_en ASC`
  );
  return rows;
}

// Nueva: listado público (sin sesión) para el Home del cliente.
// Solo expone lo mínimo necesario (id y nombre) y solo sucursales activas.
async function listarPublico() {
  const { rows } = await pool.query(
    `SELECT id, nombre, direccion
     FROM sucursales WHERE activo = true ORDER BY nombre ASC`
  );
  return rows;
}

async function crear({ nombre, direccion, telefono }) {
  const { rows } = await pool.query(
    `INSERT INTO sucursales (nombre, direccion, telefono)
     VALUES ($1, $2, $3) RETURNING *`,
    [nombre, direccion || null, telefono || null]
  );
  return rows[0];
}

async function actualizar(id, { nombre, direccion, telefono, latitud, longitud }) {
  const { rows } = await pool.query(
    `UPDATE sucursales
     SET nombre = $1, direccion = $2, telefono = $3,
         latitud = COALESCE($4, latitud), longitud = COALESCE($5, longitud)
     WHERE id = $6 RETURNING *`,
    [nombre, direccion || null, telefono || null, latitud ?? null, longitud ?? null, id]
  );
  return rows[0];
}

async function cambiarEstado(id, activo) {
  const { rows } = await pool.query(
    `UPDATE sucursales SET activo = $1 WHERE id = $2 RETURNING *`,
    [activo, id]
  );
  return rows[0];
}

module.exports = { listar, listarPublico, crear, actualizar, cambiarEstado };