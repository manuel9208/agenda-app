const pool = require('../config/db');
const crypto = require('crypto');

function generarTokenAgente() {
  return crypto.randomBytes(32).toString('hex');
}

// Valida que la sucursal pertenezca a la empresa del solicitante.
async function sucursalPerteneceAEmpresa(sucursal_id, empresa_id) {
  const { rows } = await pool.query(
    'SELECT id FROM sucursales WHERE id = $1 AND empresa_id = $2',
    [sucursal_id, empresa_id]
  );
  return rows.length > 0;
}

async function listar(sucursal_id, empresa_id) {
  const params = [empresa_id];
  let condicion = 'e.empresa_id = $1';
  if (sucursal_id) {
    params.push(sucursal_id);
    condicion += ` AND e.sucursal_id = $${params.length}`;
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

async function crear({ sucursal_id, nombre, tipo_lector, empresa_id }) {
  const tiposValidos = ['5300', 'zk4500'];
  if (!tiposValidos.includes(tipo_lector)) {
    throw new Error('TIPO_LECTOR_INVALIDO');
  }

  const perteneceAEmpresa = await sucursalPerteneceAEmpresa(sucursal_id, empresa_id);
  if (!perteneceAEmpresa) {
    throw new Error('SUCURSAL_INVALIDA');
  }

  const token_agente = generarTokenAgente();

  const { rows } = await pool.query(
    `INSERT INTO estaciones_checado (sucursal_id, nombre, tipo_lector, token_agente, empresa_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, sucursal_id, nombre, tipo_lector, token_agente, activo, creado_en`,
    [sucursal_id, nombre, tipo_lector, token_agente, empresa_id]
  );
  return rows[0];
}

async function regenerarToken(id, empresa_id) {
  const token_agente = generarTokenAgente();
  const { rows } = await pool.query(
    `UPDATE estaciones_checado SET token_agente = $1 WHERE id = $2 AND empresa_id = $3
     RETURNING id, sucursal_id, nombre, tipo_lector, token_agente`,
    [token_agente, id, empresa_id]
  );
  return rows[0] || null;
}

async function cambiarEstado(id, empresa_id, activo) {
  const { rows } = await pool.query(
    `UPDATE estaciones_checado SET activo = $1 WHERE id = $2 AND empresa_id = $3 RETURNING *`,
    [activo, id, empresa_id]
  );
  return rows[0] || null;
}

// Usado por el Agente de Checado para autenticarse (no es un login humano).
// token_agente es único GLOBALMENTE (token físico de hardware), por eso NO
// se filtra por empresa_id en la búsqueda — pero sí se devuelve empresa_id
// en el resultado, para que el flujo de registro de asistencia (que SÍ
// requiere saber la empresa) no tenga que hacer un JOIN extra.
async function obtenerPorToken(token_agente) {
  const { rows } = await pool.query(
    `SELECT id, sucursal_id, nombre, tipo_lector, activo, empresa_id
     FROM estaciones_checado WHERE token_agente = $1`,
    [token_agente]
  );
  return rows[0] || null;
}

module.exports = { listar, crear, regenerarToken, cambiarEstado, obtenerPorToken };