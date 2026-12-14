const pool = require('../config/db');

async function listar(empresa_id) {
  const { rows } = await pool.query(
    `SELECT id, nombre, direccion, telefono, activo, creado_en, latitud, longitud
     FROM sucursales WHERE empresa_id = $1 ORDER BY creado_en ASC`,
    [empresa_id]
  );
  return rows;
}

// Listado público (sin sesión) para el Home del cliente.
// Solo expone lo mínimo necesario (id y nombre) y solo sucursales activas
// DE LA EMPRESA que mandó el header X-Empresa-Slug.
async function listarPublico(empresa_id) {
  const { rows } = await pool.query(
    `SELECT id, nombre, direccion
     FROM sucursales WHERE activo = true AND empresa_id = $1 ORDER BY nombre ASC`,
    [empresa_id]
  );
  return rows;
}

async function crear({ nombre, direccion, telefono, empresa_id }) {
  const { rows } = await pool.query(
    `INSERT INTO sucursales (nombre, direccion, telefono, empresa_id)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [nombre, direccion || null, telefono || null, empresa_id]
  );
  return rows[0];
}

async function actualizar(id, empresa_id, { nombre, direccion, telefono, latitud, longitud }) {
  const { rows } = await pool.query(
    `UPDATE sucursales
     SET nombre = $1, direccion = $2, telefono = $3,
         latitud = COALESCE($4, latitud), longitud = COALESCE($5, longitud)
     WHERE id = $6 AND empresa_id = $7 RETURNING *`,
    [nombre, direccion || null, telefono || null, latitud ?? null, longitud ?? null, id, empresa_id]
  );
  return rows[0];
}

async function cambiarEstado(id, empresa_id, activo) {
  const { rows } = await pool.query(
    `UPDATE sucursales SET activo = $1 WHERE id = $2 AND empresa_id = $3 RETURNING *`,
    [activo, id, empresa_id]
  );
  return rows[0];
}

module.exports = { listar, listarPublico, crear, actualizar, cambiarEstado };