const pool = require('../config/db');

async function obtenerVinculoActivo(usuario_id, tipo_vinculo, empresa_id) {
  const { rows } = await pool.query(
    `SELECT * FROM dispositivos_vinculados
     WHERE usuario_id = $1 AND tipo_vinculo = $2 AND empresa_id = $3 AND activo = TRUE`,
    [usuario_id, tipo_vinculo, empresa_id]
  );
  return rows[0] || null;
}

async function obtenerPorIdentificador(identificador_dispositivo, tipo_vinculo, empresa_id) {
  const { rows } = await pool.query(
    `SELECT d.*, u.nombre AS usuario_nombre
     FROM dispositivos_vinculados d
     JOIN usuarios u ON u.id = d.usuario_id
     WHERE d.identificador_dispositivo = $1 AND d.tipo_vinculo = $2
       AND d.empresa_id = $3 AND d.activo = TRUE`,
    [identificador_dispositivo, tipo_vinculo, empresa_id]
  );
  return rows[0] || null;
}

// Verifica que el usuario al que se le va a vincular el dispositivo
// pertenezca a la misma empresa de quien ejecuta la acción.
async function usuarioPerteneceAEmpresa(usuario_id, empresa_id) {
  const { rows } = await pool.query(
    'SELECT id FROM usuarios WHERE id = $1 AND empresa_id = $2',
    [usuario_id, empresa_id]
  );
  return rows.length > 0;
}

// Vincula un dispositivo a un usuario. Si el usuario ya tenía otro
// dispositivo vinculado para ese mismo tipo, ese anterior se desactiva
// automáticamente (un usuario solo puede tener UN dispositivo activo
// por tipo de vínculo a la vez, DENTRO de su propia empresa).
async function vincular({ usuario_id, tipo_vinculo, identificador_dispositivo, vinculado_por, empresa_id }) {
  const usuarioValido = await usuarioPerteneceAEmpresa(usuario_id, empresa_id);
  if (!usuarioValido) {
    throw new Error('USUARIO_INVALIDO');
  }

  // Blindaje anti-suplantación: si ESE dispositivo ya está vinculado
  // y activo a OTRO usuario distinto DENTRO DE LA MISMA EMPRESA, se
  // rechaza. Un mismo dispositivo físico SÍ puede usarse en empresas
  // distintas sin conflicto (son negocios independientes).
  const yaUsadoPorOtro = await obtenerPorIdentificador(identificador_dispositivo, tipo_vinculo, empresa_id);
  if (yaUsadoPorOtro && yaUsadoPorOtro.usuario_id !== Number(usuario_id)) {
    throw new Error('DISPOSITIVO_YA_VINCULADO_A_OTRO');
  }

  // Si el usuario ya tiene un vínculo activo del mismo tipo, lo desactivamos.
  await pool.query(
    `UPDATE dispositivos_vinculados SET activo = FALSE, desvinculado_en = NOW(), desvinculado_por = $1
     WHERE usuario_id = $2 AND tipo_vinculo = $3 AND empresa_id = $4 AND activo = TRUE`,
    [vinculado_por, usuario_id, tipo_vinculo, empresa_id]
  );

  const { rows } = await pool.query(
    `INSERT INTO dispositivos_vinculados (usuario_id, tipo_vinculo, identificador_dispositivo, vinculado_por, empresa_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [usuario_id, tipo_vinculo, identificador_dispositivo, vinculado_por, empresa_id]
  );
  return rows[0];
}

// Solo admin/gerente pueden desvincular (se valida en el controller con
// el middleware de rol; aquí solo ejecutamos la acción, acotada a empresa).
async function desvincular(id, empresa_id, desvinculado_por) {
  const { rows } = await pool.query(
    `UPDATE dispositivos_vinculados
     SET activo = FALSE, desvinculado_en = NOW(), desvinculado_por = $1
     WHERE id = $2 AND empresa_id = $3
     RETURNING *`,
    [desvinculado_por, id, empresa_id]
  );
  return rows[0] || null;
}

async function listarPorUsuario(usuario_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT * FROM dispositivos_vinculados WHERE usuario_id = $1 AND empresa_id = $2 ORDER BY vinculado_en DESC`,
    [usuario_id, empresa_id]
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