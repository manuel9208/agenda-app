const pool = require('../config/db');

// ============================================================
// SERVICIOS
// ============================================================

// Público: lista servicios activos de una sucursal + los globales (sucursal_id NULL)
async function listarServiciosPublico(sucursal_id) {
  const { rows } = await pool.query(
    `SELECT id, sucursal_id, nombre, descripcion, precio, duracion_minutos, imagen_url
     FROM servicios
     WHERE activo = true AND (sucursal_id = $1 OR sucursal_id IS NULL)
     ORDER BY nombre ASC`,
    [sucursal_id]
  );
  return rows;
}

// Admin/Gerente: lista TODOS los servicios (activos e inactivos) para gestionarlos
// Si se manda sucursal_id, filtra por esa sucursal + los globales. Si no, trae todo.
async function listarServiciosAdmin(sucursal_id) {
  if (sucursal_id) {
    const { rows } = await pool.query(
      `SELECT * FROM servicios WHERE sucursal_id = $1 OR sucursal_id IS NULL ORDER BY nombre ASC`,
      [sucursal_id]
    );
    return rows;
  }
  const { rows } = await pool.query(`SELECT * FROM servicios ORDER BY nombre ASC`);
  return rows;
}

async function crearServicio({ sucursal_id, nombre, descripcion, precio, duracion_minutos, imagen_url }) {
  if (!nombre || precio === undefined || precio === null) {
    const error = new Error('El nombre y el precio del servicio son obligatorios.');
    error.status = 400;
    throw error;
  }
  const { rows } = await pool.query(
    `INSERT INTO servicios (sucursal_id, nombre, descripcion, precio, duracion_minutos, imagen_url)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [sucursal_id || null, nombre, descripcion || null, precio, duracion_minutos || 30, imagen_url || null]
  );
  return rows[0];
}

async function actualizarServicio(id, { sucursal_id, nombre, descripcion, precio, duracion_minutos, imagen_url, activo }) {
  const { rows } = await pool.query(
    `UPDATE servicios SET
       sucursal_id = $1,
       nombre = COALESCE($2, nombre),
       descripcion = $3,
       precio = COALESCE($4, precio),
       duracion_minutos = COALESCE($5, duracion_minutos),
       imagen_url = $6,
       activo = COALESCE($7, activo)
     WHERE id = $8 RETURNING *`,
    [sucursal_id ?? null, nombre, descripcion ?? null, precio, duracion_minutos, imagen_url ?? null, activo, id]
  );
  if (rows.length === 0) {
    const error = new Error('Servicio no encontrado.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function eliminarServicio(id) {
  // Borrado lógico: se desactiva, nunca se elimina físicamente (preserva histórico de citas)
  const { rows } = await pool.query(
    `UPDATE servicios SET activo = false WHERE id = $1 RETURNING *`,
    [id]
  );
  if (rows.length === 0) {
    const error = new Error('Servicio no encontrado.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

// ============================================================
// PRODUCTOS
// ============================================================

async function listarProductosPublico(sucursal_id) {
  const { rows } = await pool.query(
    `SELECT id, sucursal_id, nombre, descripcion, precio, stock, imagen_url
     FROM productos
     WHERE activo = true AND (sucursal_id = $1 OR sucursal_id IS NULL)
     ORDER BY nombre ASC`,
    [sucursal_id]
  );
  return rows;
}

async function listarProductosAdmin(sucursal_id) {
  if (sucursal_id) {
    const { rows } = await pool.query(
      `SELECT * FROM productos WHERE sucursal_id = $1 OR sucursal_id IS NULL ORDER BY nombre ASC`,
      [sucursal_id]
    );
    return rows;
  }
  const { rows } = await pool.query(`SELECT * FROM productos ORDER BY nombre ASC`);
  return rows;
}

async function crearProducto({ sucursal_id, nombre, descripcion, precio, stock, imagen_url }) {
  if (!nombre || precio === undefined || precio === null) {
    const error = new Error('El nombre y el precio del producto son obligatorios.');
    error.status = 400;
    throw error;
  }
  const { rows } = await pool.query(
    `INSERT INTO productos (sucursal_id, nombre, descripcion, precio, stock, imagen_url)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [sucursal_id || null, nombre, descripcion || null, precio, stock || 0, imagen_url || null]
  );
  return rows[0];
}

async function actualizarProducto(id, { sucursal_id, nombre, descripcion, precio, stock, imagen_url, activo }) {
  const { rows } = await pool.query(
    `UPDATE productos SET
       sucursal_id = $1,
       nombre = COALESCE($2, nombre),
       descripcion = $3,
       precio = COALESCE($4, precio),
       stock = COALESCE($5, stock),
       imagen_url = $6,
       activo = COALESCE($7, activo)
     WHERE id = $8 RETURNING *`,
    [sucursal_id ?? null, nombre, descripcion ?? null, precio, stock, imagen_url ?? null, activo, id]
  );
  if (rows.length === 0) {
    const error = new Error('Producto no encontrado.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function eliminarProducto(id) {
  const { rows } = await pool.query(
    `UPDATE productos SET activo = false WHERE id = $1 RETURNING *`,
    [id]
  );
  if (rows.length === 0) {
    const error = new Error('Producto no encontrado.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

module.exports = {
  listarServiciosPublico,
  listarServiciosAdmin,
  crearServicio,
  actualizarServicio,
  eliminarServicio,
  listarProductosPublico,
  listarProductosAdmin,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
};