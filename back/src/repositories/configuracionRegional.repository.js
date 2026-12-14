const pool = require('../config/db');

function exigirEmpresa(empresaId) {
  if (!empresaId) {
    const error = new Error('Consulta sin empresa bloqueada por aislamiento multi-tenant.');
    error.status = 500;
    throw error;
  }
}

async function obtenerZonasEmpresaYSucursal(empresaId, sucursalId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `SELECT e.zona_horaria AS zona_empresa,
            s.id AS sucursal_id, s.zona_horaria AS zona_sucursal, s.activo AS sucursal_activa
     FROM empresas e
     LEFT JOIN sucursales s ON s.id = $2 AND s.empresa_id = e.id
     WHERE e.id = $1`,
    [empresaId, sucursalId || null]
  );
  return rows[0] || null;
}

async function obtenerHorario(empresaId, sucursalId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `SELECT horario_apertura, horario_cierre
     FROM configuracion
     WHERE empresa_id = $1 AND (sucursal_id = $2 OR sucursal_id IS NULL)
     ORDER BY sucursal_id NULLS LAST
     LIMIT 1`,
    [empresaId, sucursalId || null]
  );
  return rows[0] || null;
}

async function obtenerZonaEmpresa(empresaId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query('SELECT id, nombre, zona_horaria FROM empresas WHERE id = $1', [empresaId]);
  return rows[0] || null;
}

async function listarSucursales(empresaId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `SELECT id, nombre, zona_horaria, activo
     FROM sucursales WHERE empresa_id = $1
     ORDER BY nombre ASC
     LIMIT 500`,
    [empresaId]
  );
  return rows;
}

async function actualizarZonaEmpresa(empresaId, zona) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    'UPDATE empresas SET zona_horaria = $2 WHERE id = $1 RETURNING id, zona_horaria',
    [empresaId, zona]
  );
  return rows[0] || null;
}

async function actualizarZonaSucursal(empresaId, sucursalId, zona) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `UPDATE sucursales SET zona_horaria = $3
     WHERE id = $2 AND empresa_id = $1
     RETURNING id, nombre, zona_horaria`,
    [empresaId, sucursalId, zona]
  );
  return rows[0] || null;
}

module.exports = {
  obtenerZonasEmpresaYSucursal,
  obtenerHorario,
  obtenerZonaEmpresa,
  listarSucursales,
  actualizarZonaEmpresa,
  actualizarZonaSucursal,
};