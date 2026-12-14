const pool = require('../config/db');
const { calcularDistanciaMetros } = require('../utils/geo');
const configuracionAsistenciaService = require('./configuracionAsistencia.service');
const dispositivosService = require('./dispositivos.service');

// -----------------------------------------------------------------
// VALIDACIÓN DE UBICACIÓN (estricta, según el modo configurado)
// -----------------------------------------------------------------
async function validarUbicacion(config, sucursal, { latitud, longitud, ip }) {
  if (config.validacion_modo === 'ninguna') {
    return { ok: true };
  }

  const requiereGps = config.validacion_modo === 'gps' || config.validacion_modo === 'ambos';
  const requiereIp = config.validacion_modo === 'ip' || config.validacion_modo === 'ambos';

  let gpsOk = true;
  let ipOk = true;

  if (requiereGps) {
    if (!latitud || !longitud || !sucursal.latitud || !sucursal.longitud) {
      return { ok: false, motivo: 'No se pudo determinar tu ubicación GPS o la sucursal no tiene coordenadas configuradas.' };
    }
    const distancia = calcularDistanciaMetros(latitud, longitud, sucursal.latitud, sucursal.longitud);
    gpsOk = distancia <= config.radio_metros;
    if (!gpsOk) {
      return { ok: false, motivo: `Estás fuera del rango permitido (${Math.round(distancia)}m, máximo ${config.radio_metros}m).` };
    }
  }

  if (requiereIp) {
    if (!config.ip_fija_sucursal) {
      return { ok: false, motivo: 'Esta sucursal no tiene una IP de referencia configurada.' };
    }
    ipOk = ip === config.ip_fija_sucursal;
    if (!ipOk) {
      return { ok: false, motivo: 'Tu conexión no coincide con la red autorizada de la sucursal.' };
    }
  }

  return { ok: gpsOk && ipOk };
}

// -----------------------------------------------------------------
// CÁLCULO DEL LÍMITE DE SALIDA, RESPETANDO TURNOS NOCTURNOS
// Se calcula automáticamente a partir de horarios_empleados, sin
// necesitar ningún flag manual de "es nocturno" por empleado.
// -----------------------------------------------------------------
async function calcularLimiteSalida(usuario_id, empresa_id, fechaEntrada, margenHoras) {
  const diaSemana = fechaEntrada.getDay(); // 0=domingo...6=sábado

  const { rows } = await pool.query(
    `SELECT hora_entrada, hora_salida FROM horarios_empleados
     WHERE usuario_id = $1 AND empresa_id = $2 AND dia_semana = $3`,
    [usuario_id, empresa_id, diaSemana]
  );

  if (rows.length === 0) {
    // Sin horario definido: usamos un límite genérico (margen desde la entrada)
    return new Date(fechaEntrada.getTime() + margenHoras * 60 * 60 * 1000);
  }

  const { hora_entrada, hora_salida } = rows[0];
  const [hE, mE] = hora_entrada.split(':').map(Number);
  const [hS, mS] = hora_salida.split(':').map(Number);

  const salidaProgramada = new Date(fechaEntrada);
  salidaProgramada.setHours(hS, mS, 0, 0);

  // Si la hora de salida es MENOR que la de entrada, el turno cruza la
  // medianoche (ej. entra 22:00, sale 06:00) -> sumamos un día.
  const cruzaMedianoche = (hS * 60 + mS) < (hE * 60 + mE);
  if (cruzaMedianoche) {
    salidaProgramada.setDate(salidaProgramada.getDate() + 1);
  }

  return new Date(salidaProgramada.getTime() + margenHoras * 60 * 60 * 1000);
}

async function obtenerUltimoChecado(usuario_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT * FROM asistencias WHERE usuario_id = $1 AND empresa_id = $2 ORDER BY fecha_hora DESC LIMIT 1`,
    [usuario_id, empresa_id]
  );
  return rows[0] || null;
}

async function marcarComoSalidaOlvidada(asistenciaId, empresa_id) {
  await pool.query(
    `UPDATE asistencias SET salida_olvidada = TRUE WHERE id = $1 AND empresa_id = $2`,
    [asistenciaId, empresa_id]
  );
}

// -----------------------------------------------------------------
// REGISTRAR UN CHECADO
// -----------------------------------------------------------------
async function registrarChecado({
  usuario_id, sucursal_id, tipo_checado, metodo_usado,
  estacion_id, identificador_dispositivo,
  latitud, longitud, ip, pin, empresa_id
}) {
  const config = await configuracionAsistenciaService.obtenerPorSucursal(sucursal_id, empresa_id);

  const metodosHabilitados = {
    huella_estacion: config.metodo_huella_estacion_habilitado,
    pin: config.metodo_pin_habilitado,
    webauthn_movil: config.metodo_webauthn_movil_habilitado,
  };

  if (!metodosHabilitados[metodo_usado]) {
    throw new Error('METODO_NO_HABILITADO');
  }

  if (!['entrada', 'salida'].includes(tipo_checado)) {
    throw new Error('TIPO_CHECADO_INVALIDO');
  }

  let dispositivo_id = null;

  // Huella en estación física: NO requiere vínculo de dispositivo
  // (la huella en sí ya evita la suplantación), pero SÍ requiere
  // una estación válida, activa Y de la misma empresa.
  if (metodo_usado === 'huella_estacion') {
    if (!estacion_id) throw new Error('ESTACION_REQUERIDA');
    const { rows } = await pool.query(
      `SELECT * FROM estaciones_checado WHERE id = $1 AND empresa_id = $2 AND activo = TRUE`,
      [estacion_id, empresa_id]
    );
    if (rows.length === 0) throw new Error('ESTACION_INVALIDA');
  }

  // PIN y WebAuthn móvil: SÍ requieren dispositivo vinculado al usuario,
  // y ese dispositivo debe pertenecer exclusivamente a él, DENTRO de la
  // misma empresa.
  if (metodo_usado === 'pin' || metodo_usado === 'webauthn_movil') {
    if (!identificador_dispositivo) throw new Error('DISPOSITIVO_REQUERIDO');

    const vinculo = await dispositivosService.obtenerPorIdentificador(identificador_dispositivo, metodo_usado, empresa_id);
    if (!vinculo || vinculo.usuario_id !== Number(usuario_id)) {
      throw new Error('DISPOSITIVO_NO_VINCULADO');
    }
    dispositivo_id = vinculo.id;

    if (metodo_usado === 'pin') {
      const usuariosService = require('./usuarios.service');
      const pinValido = await usuariosService.validarPin(usuario_id, pin);
      if (!pinValido) throw new Error('PIN_INCORRECTO');
    }
  }

  // Validación de ubicación (estricta, según modo configurado)
  const sucursalResult = await pool.query(
    'SELECT id, latitud, longitud FROM sucursales WHERE id = $1 AND empresa_id = $2',
    [sucursal_id, empresa_id]
  );
  const sucursal = sucursalResult.rows[0];
  if (!sucursal) {
    throw new Error('SUCURSAL_INVALIDA');
  }

  const resultadoUbicacion = await validarUbicacion(config, sucursal, { latitud, longitud, ip });
  if (!resultadoUbicacion.ok) {
    const error = new Error('UBICACION_NO_VALIDA');
    error.detalle = resultadoUbicacion.motivo;
    throw error;
  }

  // Si es un checado de "entrada", revisamos si la entrada anterior
  // (sin salida) ya pasó su límite -> se marca como salida olvidada.
  if (tipo_checado === 'entrada') {
    const ultimo = await obtenerUltimoChecado(usuario_id, empresa_id);
    if (ultimo && ultimo.tipo_checado === 'entrada') {
      const limite = await calcularLimiteSalida(usuario_id, empresa_id, new Date(ultimo.fecha_hora), config.margen_horas_salida_olvidada);
      if (new Date() > limite) {
        await marcarComoSalidaOlvidada(ultimo.id, empresa_id);
      }
    }
  }

  const { rows } = await pool.query(
    `INSERT INTO asistencias
        (usuario_id, sucursal_id, tipo_checado, metodo_usado, estacion_id, dispositivo_id,
         latitud, longitud, ip_detectada, validacion_ubicacion_ok, empresa_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [usuario_id, sucursal_id, tipo_checado, metodo_usado, estacion_id || null, dispositivo_id,
     latitud || null, longitud || null, ip || null, true, empresa_id]
  );

  return rows[0];
}

async function listarPendientesRevision(sucursal_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT a.*, u.nombre AS usuario_nombre
     FROM asistencias a
     JOIN usuarios u ON u.id = a.usuario_id
     WHERE a.sucursal_id = $1 AND a.empresa_id = $2 AND a.salida_olvidada = TRUE AND a.corregido_en IS NULL
     ORDER BY a.fecha_hora DESC`,
    [sucursal_id, empresa_id]
  );
  return rows;
}

async function corregirSalidaOlvidada(id, empresa_id, { fecha_hora_salida, nota }, corregido_por) {
  const { rows } = await pool.query(
    `UPDATE asistencias
     SET corregido_por = $1, corregido_en = NOW(), nota_correccion = $2
     WHERE id = $3 AND empresa_id = $4
     RETURNING *`,
    [corregido_por, nota || null, id, empresa_id]
  );

  if (rows.length === 0) return null;

  const original = rows[0];
  const salidaManual = await pool.query(
    `INSERT INTO asistencias (usuario_id, sucursal_id, tipo_checado, metodo_usado, fecha_hora, validacion_ubicacion_ok, corregido_por, corregido_en, nota_correccion, empresa_id)
     VALUES ($1, $2, 'salida', 'correccion_manual', $3, TRUE, $4, NOW(), $5, $6)
     RETURNING *`,
    [original.usuario_id, original.sucursal_id, fecha_hora_salida, corregido_por, nota || 'Corrección manual de salida olvidada', empresa_id]
  );

  return { original, salidaManual: salidaManual.rows[0] };
}

async function listarPorUsuario(usuario_id, empresa_id, { desde, hasta } = {}) {
  const params = [usuario_id, empresa_id];
  let condicionFechas = '';

  if (desde) {
    params.push(desde);
    condicionFechas += ` AND fecha_hora >= $${params.length}`;
  }
  if (hasta) {
    params.push(hasta);
    condicionFechas += ` AND fecha_hora <= $${params.length}`;
  }

  const { rows } = await pool.query(
    `SELECT * FROM asistencias WHERE usuario_id = $1 AND empresa_id = $2 ${condicionFechas} ORDER BY fecha_hora DESC`,
    params
  );
  return rows;
}

module.exports = {
  registrarChecado,
  listarPendientesRevision,
  corregirSalidaOlvidada,
  listarPorUsuario,
  obtenerUltimoChecado
};