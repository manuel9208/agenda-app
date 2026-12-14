const pool = require('../config/db');

const COLUMNAS_CONFIG = 'id, empresa_id, sucursal_id, activo, lada, recordatorio_minutos, eventos, destinatarios, plantillas, actualizado_en';

function exigirEmpresa(empresaId) {
  if (!empresaId) {
    const error = new Error('Consulta sin empresa bloqueada por aislamiento multi-tenant.');
    error.status = 500;
    throw error;
  }
}

function json(valor) {
  return valor === null || valor === undefined ? null : JSON.stringify(valor);
}

// ---------- EMPRESAS / SUCURSALES ----------

// Tabla raíz de tenants: se usa solo para recorrer empresa por empresa (jobs/arranque).
async function listarEmpresasActivas() {
  const { rows } = await pool.query('SELECT id, nombre FROM empresas WHERE activo = true ORDER BY id ASC');
  return rows;
}

async function obtenerEmpresa(empresaId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query('SELECT id, nombre, zona_horaria FROM empresas WHERE id = $1', [empresaId]);
  return rows[0] || null;
}

async function sucursalPerteneceAEmpresa(empresaId, sucursalId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query('SELECT id FROM sucursales WHERE id = $1 AND empresa_id = $2', [sucursalId, empresaId]);
  return rows.length > 0;
}

async function listarSucursalesEmpresa(empresaId, { soloActivas = false } = {}) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `SELECT s.id, s.nombre, s.activo, s.zona_horaria, e.zona_horaria AS zona_empresa
     FROM sucursales s
     JOIN empresas e ON e.id = s.empresa_id
     WHERE s.empresa_id = $1 ${soloActivas ? 'AND s.activo = true' : ''}
     ORDER BY s.nombre ASC
     LIMIT 500`,
    [empresaId]
  );
  return rows;
}

// ---------- AUTH DE BAILEYS (cifrado) ----------

async function leerDatosAuth(empresaId, claveSesion, tipos) {
  exigirEmpresa(empresaId);
  if (!tipos || tipos.length === 0) return [];
  const { rows } = await pool.query(
    `SELECT tipo_dato, valor_cifrado, iv, auth_tag
     FROM whatsapp_sesiones
     WHERE empresa_id = $1 AND clave_sesion = $2 AND tipo_dato = ANY($3::text[])`,
    [empresaId, claveSesion, tipos]
  );
  return rows;
}

async function guardarDatosAuth(empresaId, sucursalId, claveSesion, items) {
  exigirEmpresa(empresaId);
  if (!items || items.length === 0) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const it of items) {
      await client.query(
        `INSERT INTO whatsapp_sesiones (empresa_id, sucursal_id, clave_sesion, tipo_dato, valor_cifrado, iv, auth_tag)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (empresa_id, clave_sesion, tipo_dato)
         DO UPDATE SET valor_cifrado = EXCLUDED.valor_cifrado, iv = EXCLUDED.iv,
                       auth_tag = EXCLUDED.auth_tag, actualizado_en = NOW()`,
        [empresaId, sucursalId || null, claveSesion, it.tipo, it.valorCifrado, it.iv, it.authTag]
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function borrarDatosAuth(empresaId, claveSesion, tipos) {
  exigirEmpresa(empresaId);
  if (!tipos || tipos.length === 0) return;
  await pool.query(
    'DELETE FROM whatsapp_sesiones WHERE empresa_id = $1 AND clave_sesion = $2 AND tipo_dato = ANY($3::text[])',
    [empresaId, claveSesion, tipos]
  );
}

async function borrarSesionCompleta(empresaId, claveSesion) {
  exigirEmpresa(empresaId);
  await pool.query('DELETE FROM whatsapp_sesiones WHERE empresa_id = $1 AND clave_sesion = $2', [empresaId, claveSesion]);
}

// ---------- CONEXIONES ----------

async function guardarConexion(empresaId, sucursalId, claveSesion, { estado, numero, vinculado, ultimoError }) {
  exigirEmpresa(empresaId);
  await pool.query(
    `INSERT INTO whatsapp_conexiones (empresa_id, sucursal_id, clave_sesion, estado, numero, vinculado, ultimo_error)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (empresa_id, clave_sesion)
     DO UPDATE SET estado = EXCLUDED.estado, numero = EXCLUDED.numero, vinculado = EXCLUDED.vinculado,
                   ultimo_error = EXCLUDED.ultimo_error, actualizado_en = NOW()`,
    [empresaId, sucursalId || null, claveSesion, estado, numero || null, !!vinculado, ultimoError || null]
  );
}

async function obtenerConexion(empresaId, claveSesion) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    'SELECT * FROM whatsapp_conexiones WHERE empresa_id = $1 AND clave_sesion = $2',
    [empresaId, claveSesion]
  );
  return rows[0] || null;
}

async function listarConexiones(empresaId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    'SELECT * FROM whatsapp_conexiones WHERE empresa_id = $1 ORDER BY sucursal_id NULLS FIRST',
    [empresaId]
  );
  return rows;
}

// ---------- CONFIGURACIÓN ----------

async function obtenerConfigs(empresaId, sucursalId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_CONFIG} FROM whatsapp_config
     WHERE empresa_id = $1 AND (sucursal_id IS NULL OR sucursal_id = $2)`,
    [empresaId, sucursalId || null]
  );
  return {
    empresa: rows.find((r) => r.sucursal_id === null) || null,
    sucursal: sucursalId ? rows.find((r) => Number(r.sucursal_id) === Number(sucursalId)) || null : null,
  };
}

async function guardarConfig(empresaId, sucursalId, datos) {
  exigirEmpresa(empresaId);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existente = sucursalId
      ? await client.query('SELECT id FROM whatsapp_config WHERE empresa_id = $1 AND sucursal_id = $2 FOR UPDATE', [empresaId, sucursalId])
      : await client.query('SELECT id FROM whatsapp_config WHERE empresa_id = $1 AND sucursal_id IS NULL FOR UPDATE', [empresaId]);

    const valores = [
      datos.activo, datos.lada, datos.recordatorio_minutos,
      json(datos.eventos), json(datos.destinatarios), json(datos.plantillas),
    ];

    let resultado;
    if (existente.rows.length > 0) {
      resultado = await client.query(
        `UPDATE whatsapp_config
         SET activo = $1, lada = $2, recordatorio_minutos = $3,
             eventos = $4::jsonb, destinatarios = $5::jsonb, plantillas = $6::jsonb, actualizado_en = NOW()
         WHERE id = $7 AND empresa_id = $8
         RETURNING ${COLUMNAS_CONFIG}`,
        [...valores, existente.rows[0].id, empresaId]
      );
    } else {
      resultado = await client.query(
        `INSERT INTO whatsapp_config (activo, lada, recordatorio_minutos, eventos, destinatarios, plantillas, empresa_id, sucursal_id)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8)
         RETURNING ${COLUMNAS_CONFIG}`,
        [...valores, empresaId, sucursalId || null]
      );
    }
    await client.query('COMMIT');
    return resultado.rows[0];
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function eliminarConfigSucursal(empresaId, sucursalId) {
  exigirEmpresa(empresaId);
  await pool.query('DELETE FROM whatsapp_config WHERE empresa_id = $1 AND sucursal_id = $2', [empresaId, sucursalId]);
}

// ---------- ENVÍOS ----------

async function registrarEnvio({ empresaId, sucursalId, citaId, evento, destinatario, telefono, estado, error }) {
  exigirEmpresa(empresaId);
  await pool.query(
    `INSERT INTO whatsapp_envios (empresa_id, sucursal_id, cita_id, evento, destinatario, telefono, estado, error)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [empresaId, sucursalId || null, citaId || null, evento, destinatario, telefono || null, estado, error ? String(error).slice(0, 500) : null]
  );
}

async function listarEnvios(empresaId, { sucursalId = null, limite = 20, offset = 0 } = {}) {
  exigirEmpresa(empresaId);
  const params = [empresaId];
  let filtro = '';
  if (sucursalId) {
    params.push(sucursalId);
    filtro = ` AND sucursal_id = $${params.length}`;
  }
  const conteo = await pool.query(`SELECT COUNT(*)::int AS total FROM whatsapp_envios WHERE empresa_id = $1${filtro}`, params);
  params.push(limite, offset);
  const { rows } = await pool.query(
    `SELECT id, sucursal_id, cita_id, evento, destinatario, telefono, estado, error, creado_en
     FROM whatsapp_envios
     WHERE empresa_id = $1${filtro}
     ORDER BY creado_en DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return { envios: rows, total: conteo.rows[0].total };
}

// ---------- CITAS (datos para avisos y recordatorios) ----------

async function obtenerDatosCitaNotificacion(empresaId, citaId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `SELECT c.id, c.empresa_id, c.sucursal_id, c.cliente_id, c.barbero_id, c.estado,
            to_char(c.fecha_hora_inicio, 'YYYY-MM-DD"T"HH24:MI:SS') AS inicio_local,
            cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono,
            u.nombre AS barbero_nombre, u.telefono AS barbero_telefono,
            s.nombre AS servicio_nombre,
            suc.nombre AS sucursal_nombre,
            e.nombre AS empresa_nombre
     FROM citas c
     JOIN clientes cl   ON cl.id = c.cliente_id   AND cl.empresa_id = c.empresa_id
     JOIN usuarios u    ON u.id = c.barbero_id    AND u.empresa_id = c.empresa_id
     JOIN servicios s   ON s.id = c.servicio_id   AND s.empresa_id = c.empresa_id
     JOIN sucursales suc ON suc.id = c.sucursal_id AND suc.empresa_id = c.empresa_id
     JOIN empresas e    ON e.id = c.empresa_id
     WHERE c.id = $1 AND c.empresa_id = $2`,
    [citaId, empresaId]
  );
  return rows[0] || null;
}

async function obtenerUsuarioContacto(empresaId, usuarioId) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    'SELECT id, nombre, telefono FROM usuarios WHERE id = $1 AND empresa_id = $2',
    [usuarioId, empresaId]
  );
  return rows[0] || null;
}

// Marca (de forma atómica) las citas que entran en la ventana de recordatorio
// y devuelve sus IDs. SKIP LOCKED evita doble envío si algún día hay 2 procesos.
async function reclamarCitasParaRecordatorio(empresaId, sucursalId, zonaHoraria, minutos, limite = 50) {
  exigirEmpresa(empresaId);
  const { rows } = await pool.query(
    `UPDATE citas SET recordatorio_enviado_en = NOW()
     WHERE empresa_id = $1 AND id IN (
       SELECT id FROM citas
       WHERE empresa_id = $1 AND sucursal_id = $2
         AND estado IN ('pendiente', 'confirmada')
         AND recordatorio_enviado_en IS NULL
         AND created_at <= (NOW()::timestamp - INTERVAL '5 minutes')
         AND fecha_hora_inicio >  (NOW() AT TIME ZONE $3)
         AND fecha_hora_inicio <= (NOW() AT TIME ZONE $3) + ($4::int * INTERVAL '1 minute')
       ORDER BY fecha_hora_inicio ASC
       LIMIT $5
       FOR UPDATE SKIP LOCKED
     )
     RETURNING id`,
    [empresaId, sucursalId, zonaHoraria, minutos, limite]
  );
  return rows.map((r) => r.id);
}

module.exports = {
  listarEmpresasActivas,
  obtenerEmpresa,
  sucursalPerteneceAEmpresa,
  listarSucursalesEmpresa,
  leerDatosAuth,
  guardarDatosAuth,
  borrarDatosAuth,
  borrarSesionCompleta,
  guardarConexion,
  obtenerConexion,
  listarConexiones,
  obtenerConfigs,
  guardarConfig,
  eliminarConfigSucursal,
  registrarEnvio,
  listarEnvios,
  obtenerDatosCitaNotificacion,
  obtenerUsuarioContacto,
  reclamarCitasParaRecordatorio,
};