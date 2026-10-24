const pool = require('../config/db');

const ROLES_CON_AGENDA = ['barbero', 'jefe', 'gerente', 'admin'];

async function obtenerServicioActivo(servicio_id) {
  const { rows } = await pool.query(
    `SELECT id, nombre, precio, duracion_minutos, activo FROM servicios WHERE id = $1`,
    [servicio_id]
  );
  if (rows.length === 0 || !rows[0].activo) {
    const error = new Error('El servicio seleccionado no existe o ya no está disponible.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function obtenerBarberoValido(barbero_id, sucursal_id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, r.clave AS rol, u.sucursal_id, u.activo, u.disponible
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.id = $1`,
    [barbero_id]
  );
  if (rows.length === 0 || !rows[0].activo) {
    const error = new Error('El atendiente seleccionado no existe o está inactivo.');
    error.status = 404;
    throw error;
  }
  const barbero = rows[0];
  if (!ROLES_CON_AGENDA.includes(barbero.rol)) {
    const error = new Error('El usuario seleccionado no puede recibir citas.');
    error.status = 400;
    throw error;
  }
  if (sucursal_id && barbero.sucursal_id && Number(barbero.sucursal_id) !== Number(sucursal_id)) {
    const error = new Error('El atendiente seleccionado no pertenece a esa sucursal.');
    error.status = 400;
    throw error;
  }
  return barbero;
}

async function obtenerNivelJerarquico(rolClave) {
  const { rows } = await pool.query('SELECT nivel_jerarquico FROM roles WHERE clave = $1', [rolClave]);
  return rows.length > 0 ? rows[0].nivel_jerarquico : null;
}

async function existeTraslape(barbero_id, fecha_hora_inicio, fecha_hora_fin, excluirCitaId = null) {
  const params = [barbero_id, fecha_hora_inicio, fecha_hora_fin];
  let query = `
    SELECT id FROM citas
    WHERE barbero_id = $1
      AND estado != 'cancelada'
      AND fecha_hora_inicio < $3
      AND fecha_hora_fin > $2
  `;
  if (excluirCitaId) {
    params.push(excluirCitaId);
    query += ` AND id != $4`;
  }
  const { rows } = await pool.query(query, params);
  return rows.length > 0;
}

async function existeTraslapeBloqueo(usuario_id, fecha_hora_inicio, fecha_hora_fin) {
  const { rows } = await pool.query(
    `SELECT id FROM bloqueos_agenda
     WHERE usuario_id = $1
       AND fecha_hora_inicio < $3
       AND fecha_hora_fin > $2`,
    [usuario_id, fecha_hora_inicio, fecha_hora_fin]
  );
  return rows.length > 0;
}

async function crearCita({ sucursal_id, cliente_id, barbero_id, servicio_id, fecha_hora_inicio, notas, creado_por_usuario_id }) {
  if (!sucursal_id || !barbero_id || !servicio_id || !fecha_hora_inicio) {
    const error = new Error('Sucursal, atendiente, servicio y fecha/hora son obligatorios.');
    error.status = 400;
    throw error;
  }
  if (!cliente_id) {
    const error = new Error('Falta identificar al cliente de la cita.');
    error.status = 400;
    throw error;
  }

  const servicio = await obtenerServicioActivo(servicio_id);
  await obtenerBarberoValido(barbero_id, sucursal_id);

  const inicio = new Date(fecha_hora_inicio);
  if (isNaN(inicio.getTime())) {
    const error = new Error('La fecha/hora de la cita no es válida.');
    error.status = 400;
    throw error;
  }
  if (inicio.getTime() < Date.now() - 5 * 60 * 1000) {
    const error = new Error('No se puede agendar una cita en el pasado.');
    error.status = 400;
    throw error;
  }

  const fin = new Date(inicio.getTime() + servicio.duracion_minutos * 60000);

  const traslapadaConCita = await existeTraslape(barbero_id, inicio, fin);
  if (traslapadaConCita) {
    const error = new Error('El atendiente ya tiene una cita en ese horario. Elige otro horario.');
    error.status = 409;
    throw error;
  }

  const traslapadaConBloqueo = await existeTraslapeBloqueo(barbero_id, inicio, fin);
  if (traslapadaConBloqueo) {
    const error = new Error('El atendiente marcó ese horario como ocupado. Elige otro horario.');
    error.status = 409;
    throw error;
  }

  const { rows } = await pool.query(
    `INSERT INTO citas (sucursal_id, cliente_id, barbero_id, servicio_id, fecha_hora_inicio, fecha_hora_fin, notas, creado_por_usuario_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [sucursal_id, cliente_id, barbero_id, servicio_id, inicio, fin, notas || null, creado_por_usuario_id || null]
  );

  return rows[0];
}

async function listarCitasPorCliente(cliente_id) {
  const { rows } = await pool.query(
    `SELECT c.*, s.nombre AS servicio_nombre, s.precio AS servicio_precio,
            u.nombre AS barbero_nombre, suc.nombre AS sucursal_nombre
     FROM citas c
     JOIN servicios s ON s.id = c.servicio_id
     JOIN usuarios u ON u.id = c.barbero_id
     JOIN sucursales suc ON suc.id = c.sucursal_id
     WHERE c.cliente_id = $1
     ORDER BY c.fecha_hora_inicio DESC`,
    [cliente_id]
  );
  return rows;
}

async function listarCitasPorBarbero(barbero_id, desde, hasta) {
  const params = [barbero_id];
  let query = `
    SELECT c.*, s.nombre AS servicio_nombre, s.duracion_minutos,
           cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono
    FROM citas c
    JOIN servicios s ON s.id = c.servicio_id
    JOIN clientes cl ON cl.id = c.cliente_id
    WHERE c.barbero_id = $1 AND c.estado != 'cancelada'
  `;
  if (desde) {
    params.push(desde);
    query += ` AND c.fecha_hora_inicio >= $${params.length}`;
  }
  if (hasta) {
    params.push(hasta);
    query += ` AND c.fecha_hora_inicio <= $${params.length}`;
  }
  query += ' ORDER BY c.fecha_hora_inicio ASC';

  const { rows } = await pool.query(query, params);
  return rows;
}

async function listarCitasPorSucursal(sucursal_id, desde, hasta, solicitante = null, filtros = {}) {
  const { barbero_id, rol } = filtros;
  const params = [sucursal_id];
  let query = `
    SELECT c.*, s.nombre AS servicio_nombre,
           cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono,
           u.nombre AS barbero_nombre, r.clave AS barbero_rol
    FROM citas c
    JOIN servicios s ON s.id = c.servicio_id
    JOIN clientes cl ON cl.id = c.cliente_id
    JOIN usuarios u ON u.id = c.barbero_id
    JOIN roles r ON r.id = u.rol_id
    WHERE c.sucursal_id = $1
  `;

  if (desde) {
    params.push(desde);
    query += ` AND c.fecha_hora_inicio >= $${params.length}`;
  }
  if (hasta) {
    params.push(hasta);
    query += ` AND c.fecha_hora_inicio <= $${params.length}`;
  }

  if (solicitante && solicitante.rol !== 'adminglobal') {
    const nivelSolicitante = await obtenerNivelJerarquico(solicitante.rol);
    params.push(nivelSolicitante);
    params.push(solicitante.id);
    query += ` AND (r.nivel_jerarquico > $${params.length - 1} OR c.barbero_id = $${params.length})`;
  }

  if (barbero_id) {
    params.push(barbero_id);
    query += ` AND c.barbero_id = $${params.length}`;
  }

  if (rol) {
    params.push(rol);
    query += ` AND r.clave = $${params.length}`;
  }

  query += ' ORDER BY c.fecha_hora_inicio ASC';

  const { rows } = await pool.query(query, params);
  return rows;
}

// ------------------------------------------------------------
// Agenda general con filtros múltiples de sucursal, rol Y atendiente.
// barbero_ids: array de IDs o null/[] = "todos los atendientes".
// La jerarquía (vía "solicitante") SIEMPRE se aplica con AND.
// ------------------------------------------------------------
async function listarAgendaGeneral({ sucursal_ids, desde, hasta, solicitante, barbero_ids, roles }) {
  const params = [];
  let query = `
    SELECT c.*, s.nombre AS servicio_nombre,
           cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono,
           u.nombre AS barbero_nombre, r.clave AS barbero_rol,
           suc.nombre AS sucursal_nombre
    FROM citas c
    JOIN servicios s ON s.id = c.servicio_id
    JOIN clientes cl ON cl.id = c.cliente_id
    JOIN usuarios u ON u.id = c.barbero_id
    JOIN roles r ON r.id = u.rol_id
    JOIN sucursales suc ON suc.id = c.sucursal_id
    WHERE 1=1
  `;

  if (sucursal_ids && sucursal_ids.length > 0) {
    params.push(sucursal_ids);
    query += ` AND c.sucursal_id = ANY($${params.length})`;
  }

  if (desde) {
    params.push(desde);
    query += ` AND c.fecha_hora_inicio >= $${params.length}`;
  }
  if (hasta) {
    params.push(hasta);
    query += ` AND c.fecha_hora_inicio <= $${params.length}`;
  }

  if (solicitante && solicitante.rol !== 'adminglobal') {
    const nivelSolicitante = await obtenerNivelJerarquico(solicitante.rol);
    params.push(nivelSolicitante);
    params.push(solicitante.id);
    query += ` AND (r.nivel_jerarquico > $${params.length - 1} OR c.barbero_id = $${params.length})`;
  }

  if (barbero_ids && barbero_ids.length > 0) {
    params.push(barbero_ids);
    query += ` AND c.barbero_id = ANY($${params.length})`;
  }

  if (roles && roles.length > 0) {
    params.push(roles);
    query += ` AND r.clave = ANY($${params.length})`;
  }

  query += ' ORDER BY c.fecha_hora_inicio ASC';

  const { rows } = await pool.query(query, params);
  return rows;
}

async function obtenerCitaPorId(id) {
  const { rows } = await pool.query('SELECT * FROM citas WHERE id = $1', [id]);
  return rows[0] || null;
}

const ESTADOS_VALIDOS = ['pendiente', 'confirmada', 'completada', 'cancelada'];

async function cambiarEstadoCita(id, nuevoEstado) {
  if (!ESTADOS_VALIDOS.includes(nuevoEstado)) {
    const error = new Error('Estado de cita no válido.');
    error.status = 400;
    throw error;
  }
  const { rows } = await pool.query(
    `UPDATE citas SET estado = $1 WHERE id = $2 RETURNING *`,
    [nuevoEstado, id]
  );
  if (rows.length === 0) {
    const error = new Error('Cita no encontrada.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function listarBarberosPorSucursal(sucursal_id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, r.clave AS rol, u.disponible
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.sucursal_id = $1 AND r.clave = ANY($2) AND u.activo = true
     ORDER BY u.nombre ASC`,
    [sucursal_id, ROLES_CON_AGENDA]
  );
  return rows;
}

async function cambiarDisponibilidad(usuario_id, disponible) {
  const { rows } = await pool.query(
    `UPDATE usuarios u SET disponible = $1
     FROM roles r
     WHERE u.rol_id = r.id AND u.id = $2 AND r.clave = ANY($3)
     RETURNING u.id, u.nombre, u.sucursal_id, u.disponible`,
    [disponible, usuario_id, ROLES_CON_AGENDA]
  );
  if (rows.length === 0) {
    const error = new Error('No se pudo actualizar la disponibilidad.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function crearBloqueo({ sucursal_id, usuario_id, fecha_hora_inicio, fecha_hora_fin, motivo }) {
  const inicio = new Date(fecha_hora_inicio);
  const fin = new Date(fecha_hora_fin);

  if (isNaN(inicio.getTime()) || isNaN(fin.getTime()) || fin <= inicio) {
    const error = new Error('El rango de horario del bloqueo no es válido.');
    error.status = 400;
    throw error;
  }

  const traslapadaConCita = await existeTraslape(usuario_id, inicio, fin);
  if (traslapadaConCita) {
    const error = new Error('Ya tienes una cita agendada en ese horario.');
    error.status = 409;
    throw error;
  }

  const { rows } = await pool.query(
    `INSERT INTO bloqueos_agenda (sucursal_id, usuario_id, fecha_hora_inicio, fecha_hora_fin, motivo)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [sucursal_id, usuario_id, inicio, fin, motivo || null]
  );
  return rows[0];
}

async function listarBloqueosPorUsuario(usuario_id, desde, hasta) {
  const params = [usuario_id];
  let query = `SELECT * FROM bloqueos_agenda WHERE usuario_id = $1`;
  if (desde) {
    params.push(desde);
    query += ` AND fecha_hora_inicio >= $${params.length}`;
  }
  if (hasta) {
    params.push(hasta);
    query += ` AND fecha_hora_inicio <= $${params.length}`;
  }
  query += ' ORDER BY fecha_hora_inicio ASC';
  const { rows } = await pool.query(query, params);
  return rows;
}

async function eliminarBloqueo(id, usuario_id) {
  const { rows } = await pool.query(
    `DELETE FROM bloqueos_agenda WHERE id = $1 AND usuario_id = $2 RETURNING *`,
    [id, usuario_id]
  );
  if (rows.length === 0) {
    const error = new Error('Bloqueo no encontrado.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

module.exports = {
  ROLES_CON_AGENDA,
  crearCita,
  listarCitasPorCliente,
  listarCitasPorBarbero,
  listarCitasPorSucursal,
  listarAgendaGeneral,
  obtenerCitaPorId,
  cambiarEstadoCita,
  listarBarberosPorSucursal,
  cambiarDisponibilidad,
  crearBloqueo,
  listarBloqueosPorUsuario,
  eliminarBloqueo,
};