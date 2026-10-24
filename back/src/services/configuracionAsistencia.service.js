const pool = require('../config/db');

async function obtenerPorSucursal(sucursal_id) {
  const { rows } = await pool.query(
    `SELECT * FROM configuracion_asistencia WHERE sucursal_id = $1`,
    [sucursal_id]
  );

  if (rows.length === 0) {
    // Si por algún motivo no existe (ej. sucursal creada antes de este módulo),
    // la creamos al vuelo con los defaults.
    const { rows: nuevas } = await pool.query(
      `INSERT INTO configuracion_asistencia (sucursal_id) VALUES ($1) RETURNING *`,
      [sucursal_id]
    );
    return nuevas[0];
  }

  return rows[0];
}

async function actualizar(sucursal_id, datos) {
  const actual = await obtenerPorSucursal(sucursal_id);

  const {
    metodo_huella_estacion_habilitado = actual.metodo_huella_estacion_habilitado,
    metodo_pin_habilitado = actual.metodo_pin_habilitado,
    metodo_webauthn_movil_habilitado = actual.metodo_webauthn_movil_habilitado,
    validacion_modo = actual.validacion_modo,
    radio_metros = actual.radio_metros,
    ip_fija_sucursal = actual.ip_fija_sucursal,
    margen_horas_salida_olvidada = actual.margen_horas_salida_olvidada,
    tipos_checado_habilitados = actual.tipos_checado_habilitados,
  } = datos;

  const modosValidos = ['gps', 'ip', 'ambos', 'ninguna'];
  if (!modosValidos.includes(validacion_modo)) {
    throw new Error('MODO_VALIDACION_INVALIDO');
  }

  const { rows } = await pool.query(
    `UPDATE configuracion_asistencia SET
        metodo_huella_estacion_habilitado = $1,
        metodo_pin_habilitado = $2,
        metodo_webauthn_movil_habilitado = $3,
        validacion_modo = $4,
        radio_metros = $5,
        ip_fija_sucursal = $6,
        margen_horas_salida_olvidada = $7,
        tipos_checado_habilitados = $8,
        actualizado_en = NOW()
     WHERE sucursal_id = $9
     RETURNING *`,
    [
      metodo_huella_estacion_habilitado,
      metodo_pin_habilitado,
      metodo_webauthn_movil_habilitado,
      validacion_modo,
      radio_metros,
      ip_fija_sucursal,
      margen_horas_salida_olvidada,
      JSON.stringify(tipos_checado_habilitados),
      sucursal_id
    ]
  );

  return rows[0];
}

module.exports = { obtenerPorSucursal, actualizar };