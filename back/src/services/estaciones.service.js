const pool = require('../config/db');
const crypto = require('crypto');

function generarTokenAgente() {
  return crypto.randomBytes(32).toString('hex');
}

async function listar(sucursal_id) {
  const params = [];
  let condicion = '1=1';
  if (sucursal_id) {
    params.push(sucursal_id);
    condicion = `sucursal_id = $${params.length}`;
  }

  const { rows } = await pool.query(
    `SELECT e.id, e.sucursal_id, e.nombre, e.tipo_lector, e.activo, e.creado_en,
            s.nombre AS sucursal_nombre
     FROM estaciones_checado e
     JOIN sucursales s ON s.id = e.sucursal_id
     WHERE ${condicion}
     ORDER BY e.creado_en DESC`,
    params
  );
  return rows;
}

async function crear({ sucursal_id, nombre, tipo_lector }) {
  const tiposValidos = ['5300', 'zk4500'];
  if (!tiposValidos.includes(tipo_lector)) {
    throw new Error('TIPO_LECTOR_INVALIDO');
  }

  const token_agente = generarTokenAgente();

  const { rows } = await pool.query(
    `INSERT INTO estaciones_checado (sucursal_id, nombre, tipo_lector, token_agente)
     VALUES ($1, $2, $3, $4)
     RETURNING id, sucursal_id, nombre, tipo_lector, token_agente, activo, creado_en`,
    [sucursal_id, nombre, tipo_lector, token_agente]
  );
  return rows[0];
}

async function regenerarToken(id) {
  const token_agente = generarTokenAgente();
  const { rows } = await pool.query(
    `UPDATE estaciones_checado SET token_agente = $1 WHERE id = $2
     RETURNING id, sucursal_id, nombre, tipo_lector, token_agente`,
    [token_agente, id]
  );
  return rows[0] || null;
}

async function cambiarEstado(id, activo) {
  const { rows } = await pool.query(
    `UPDATE estaciones_checado SET activo = $1 WHERE id = $2 RETURNING *`,
    [activo, id]
  );
  return rows[0] || null;
}

// Usado por el Agente de Checado para autenticarse (no es un login humano)
async function obtenerPorToken(token_agente) {
  const { rows } = await pool.query(
    `SELECT id, sucursal_id, nombre, tipo_lector, activo
     FROM estaciones_checado WHERE token_agente = $1`,
    [token_agente]
  );
  return rows[0] || null;
}

module.exports = { listar, crear, regenerarToken, cambiarEstado, obtenerPorToken };