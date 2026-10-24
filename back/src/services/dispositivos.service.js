const pool = require('../config/db');

async function obtenerVinculoActivo(usuario_id, tipo_vinculo) {
  const { rows } = await pool.query(
    `SELECT * FROM dispositivos_vinculados
     WHERE usuario_id = $1 AND tipo_vinculo = $2 AND activo = TRUE`,
    [usuario_id, tipo_vinculo]
  );
  return rows[0] || null;
}

async function obtenerPorIdentificador(identificador_dispositivo, tipo_vinculo) {
  const { rows } = await pool.query(
    `SELECT d.*, u.nombre AS usuario_nombre
     FROM dispositivos_vinculados d
     JOIN usuarios u ON u.id = d.usuario_id
     WHERE d.identificador_dispositivo = $1 AND d.tipo_vinculo = $2 AND d.activo = TRUE`,
    [identificador_dispositivo, tipo_vinculo]
  );
  return rows[0] || null;
}

// Vincula un dispositivo a un usuario. Si el usuario ya tenía otro
// dispositivo vinculado para ese mismo tipo, ese anterior se desactiva
// automáticamente (un usuario solo puede tener UN dispositivo activo
// por tipo de vínculo a la vez).
async function vincular({ usuario_id, tipo_vinculo, identificador_dispositivo, vinculado_por }) {
  // Blindaje anti-suplantación: si ESE dispositivo ya está vinculado
  // y activo a OTRO usuario distinto, se rechaza.
  const yaUsadoPorOtro = await obtenerPorIdentificador(identificador_dispositivo, tipo_vinculo);
  if (yaUsadoPorOtro && yaUsadoPorOtro.usuario_id !== Number(usuario_id)) {
    throw new Error('DISPOSITIVO_YA_VINCULADO_A_OTRO');
  }

  // Si el usuario ya tiene un vínculo activo del mismo tipo, lo desactivamos.
  await pool.query(
    `UPDATE dispositivos_vinculados SET activo = FALSE, desvinculado_en = NOW(), desvinculado_por = $1
     WHERE usuario_id = $2 AND tipo_vinculo = $3 AND activo = TRUE`,
    [vinculado_por, usuario_id, tipo_vinculo]
  );

  const { rows } = await pool.query(
    `INSERT INTO dispositivos_vinculados (usuario_id, tipo_vinculo, identificador_dispositivo, vinculado_por)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [usuario_id, tipo_vinculo, identificador_dispositivo, vinculado_por]
  );
  return rows[0];
}

// Solo admin/gerente pueden desvincular (se valida en el controller con
// el middleware de rol; aquí solo ejecutamos la acción).
async function desvincular(id, desvinculado_por) {
  const { rows } = await pool.query(
    `UPDATE dispositivos_vinculados
     SET activo = FALSE, desvinculado_en = NOW(), desvinculado_por = $1
     WHERE id = $2
     RETURNING *`,
    [desvinculado_por, id]
  );
  return rows[0] || null;
}

async function listarPorUsuario(usuario_id) {
  const { rows } = await pool.query(
    `SELECT * FROM dispositivos_vinculados WHERE usuario_id = $1 ORDER BY vinculado_en DESC`,
    [usuario_id]
  );
  return rows;
}

module.exports = {
  obtenerVinculoActivo,
  obtenerPorIdentificador,
  vincular,
  desvincular,
  listarPorUsuario
};