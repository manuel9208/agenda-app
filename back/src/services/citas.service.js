const pool = require('../config/db');
const configuracionRegional = require('./configuracionRegional.service');
const { validarFechaCita, sumarMinutosATexto } = require('../calculos/anticipacionCita');

const ROLES_CON_AGENDA = ['barbero', 'jefe', 'gerente', 'admin'];
const ESTADOS_REPROGRAMABLES = ['pendiente', 'confirmada'];

function crearErrorCita(mensaje, status) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

// Valida fecha/hora con la zona horaria de la sucursal (o empresa).
// Cliente: 1h30 de anticipación + horario de atención. Personal: solo "no en el pasado".
// Además confirma que la sucursal pertenece a la empresa.
async function validarFechaHoraCita({ fecha_hora_inicio, empresa_id, sucursal_id, es_cliente }) {
  const contexto = await configuracionRegional.obtenerContextoAgenda(empresa_id, sucursal_id);
  const resultado = validarFechaCita({
    fechaHora: fecha_hora_inicio,
    zonaHoraria: contexto.zona_horaria,
    esCliente: !!es_cliente,
    horario: es_cliente ? { apertura: contexto.horario_apertura, cierre: contexto.horario_cierre } : null,
    anticipacionMinutos: contexto.anticipacion_minutos_cliente,
  });
  if (!resultado.ok) throw crearErrorCita(resultado.mensaje, 400);
  return resultado;
}

async function obtenerServicioActivo(servicio_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT id, nombre, precio, duracion_minutos, activo FROM servicios WHERE id = $1 AND empresa_id = $2`,
    [servicio_id, empresa_id]
  );
  if (rows.length === 0 || !rows[0].activo) {
    const error = new Error('El servicio seleccionado no existe o ya no está disponible.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function obtenerBarberoValido(barbero_id, sucursal_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, r.clave AS rol, u.sucursal_id, u.activo, u.disponible
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.id = $1 AND u.empresa_id = $2`,
    [barbero_id, empresa_id]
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

// Valida que un cliente pertenezca a la misma empresa de quien está
// agendando a su nombre (ej. un admin agendando para un cliente propio).
async function clientePerteneceAEmpresa(cliente_id, empresa_id) {
  const { rows } = await pool.query(
    'SELECT id FROM clientes WHERE id = $1 AND empresa_id = $2',
    [cliente_id, empresa_id]
  );
  return rows.length > 0;
}

// "roles" es catálogo GLOBAL del sistema, no lleva empresa_id.
async function obtenerNivelJerarquico(rolClave) {
  const { rows } = await pool.query('SELECT nivel_jerarquico FROM roles WHERE clave = $1', [rolClave]);
  return rows.length > 0 ? rows[0].nivel_jerarquico : null;
}

async function existeTraslape(barbero_id, empresa_id, fecha_hora_inicio, fecha_hora_fin, excluirCitaId = null, db = pool) {
  const params = [barbero_id, empresa_id, fecha_hora_inicio, fecha_hora_fin];
  let query = `
    SELECT id FROM citas
    WHERE barbero_id = $1 AND empresa_id = $2
      AND estado != 'cancelada'
      AND fecha_hora_inicio < $4
      AND fecha_hora_fin > $3
  `;
  if (excluirCitaId) {
    params.push(excluirCitaId);
    query += ` AND id != $5`;
  }
  const { rows } = await db.query(query, params);
  return rows.length > 0;
}

async function existeTraslapeBloqueo(usuario_id, empresa_id, fecha_hora_inicio, fecha_hora_fin, db = pool) {
  const { rows } = await db.query(
    `SELECT id FROM bloqueos_agenda
     WHERE usuario_id = $1 AND empresa_id = $2
       AND fecha_hora_inicio < $4
       AND fecha_hora_fin > $3`,
    [usuario_id, empresa_id, fecha_hora_inicio, fecha_hora_fin]
  );
  return rows.length > 0;
}

async function crearCita({ sucursal_id, cliente_id, barbero_id, servicio_id, fecha_hora_inicio, notas, creado_por_usuario_id, empresa_id, es_cliente = false }) {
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

  // Candado multi-tenant: el cliente debe pertenecer a la misma empresa
  // (relevante cuando un empleado agenda a nombre de un cliente propio).
  const clienteValido = await clientePerteneceAEmpresa(cliente_id, empresa_id);
  if (!clienteValido) {
    const error = new Error('El cliente indicado no pertenece a esta empresa.');
    error.status = 400;
    throw error;
  }

  const servicio = await obtenerServicioActivo(servicio_id, empresa_id);
  await obtenerBarberoValido(barbero_id, sucursal_id, empresa_id);

  // Hora local de la sucursal ('YYYY-MM-DD HH:mm:ss'), igual que como ya se guardaba.
  const local = await validarFechaHoraCita({ fecha_hora_inicio, empresa_id, sucursal_id, es_cliente });
  const inicio = local.texto;
  const fin = sumarMinutosATexto(inicio, servicio.duracion_minutos);

  const traslapadaConCita = await existeTraslape(barbero_id, empresa_id, inicio, fin);
  if (traslapadaConCita) {
    const error = new Error('El atendiente ya tiene una cita en ese horario. Elige otro horario.');
    error.status = 409;
    throw error;
  }

  const traslapadaConBloqueo = await existeTraslapeBloqueo(barbero_id, empresa_id, inicio, fin);
  if (traslapadaConBloqueo) {
    const error = new Error('El atendiente marcó ese horario como ocupado. Elige otro horario.');
    error.status = 409;
    throw error;
  }

  const { rows } = await pool.query(
    `INSERT INTO citas (sucursal_id, cliente_id, barbero_id, servicio_id, fecha_hora_inicio, fecha_hora_fin, notas, creado_por_usuario_id, empresa_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [sucursal_id, cliente_id, barbero_id, servicio_id, inicio, fin, notas || null, creado_por_usuario_id || null, empresa_id]
  );

  return rows[0];
}

async function listarCitasPorCliente(cliente_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT c.*, s.nombre AS servicio_nombre, s.precio AS servicio_precio,
            u.nombre AS barbero_nombre, suc.nombre AS sucursal_nombre
     FROM citas c
     JOIN servicios s ON s.id = c.servicio_id
     JOIN usuarios u ON u.id = c.barbero_id
     JOIN sucursales suc ON suc.id = c.sucursal_id
     WHERE c.cliente_id = $1 AND c.empresa_id = $2
     ORDER BY c.fecha_hora_inicio DESC`,
    [cliente_id, empresa_id]
  );
  return rows;
}

async function listarCitasPorBarbero(barbero_id, empresa_id, desde, hasta) {
  const params = [barbero_id, empresa_id];
  let query = `
    SELECT c.*, s.nombre AS servicio_nombre, s.duracion_minutos,
           cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono
    FROM citas c
    JOIN servicios s ON s.id = c.servicio_id
    JOIN clientes cl ON cl.id = c.cliente_id
    WHERE c.barbero_id = $1 AND c.empresa_id = $2 AND c.estado != 'cancelada'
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

async function listarCitasPorSucursal(sucursal_id, empresa_id, desde, hasta, solicitante = null, filtros = {}) {
  const { barbero_id, rol } = filtros;
  const params = [sucursal_id, empresa_id];
  let query = `
    SELECT c.*, s.nombre AS servicio_nombre,
           cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono,
           u.nombre AS barbero_nombre, r.clave AS barbero_rol
    FROM citas c
    JOIN servicios s ON s.id = c.servicio_id
    JOIN clientes cl ON cl.id = c.cliente_id
    JOIN usuarios u ON u.id = c.barbero_id
    JOIN roles r ON r.id = u.rol_id
    WHERE c.sucursal_id = $1 AND c.empresa_id = $2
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
// empresa_id SIEMPRE se aplica primero, es el candado más externo.
// ------------------------------------------------------------
async function listarAgendaGeneral({ empresa_id, sucursal_ids, desde, hasta, solicitante, barbero_ids, roles }) {
  const params = [empresa_id];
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
    WHERE c.empresa_id = $1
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

async function obtenerCitaPorId(id, empresa_id) {
  const { rows } = await pool.query(
    'SELECT * FROM citas WHERE id = $1 AND empresa_id = $2',
    [id, empresa_id]
  );
  return rows[0] || null;
}

const ESTADOS_VALIDOS = ['pendiente', 'confirmada', 'completada', 'cancelada'];

async function cambiarEstadoCita(id, empresa_id, nuevoEstado) {
  if (!ESTADOS_VALIDOS.includes(nuevoEstado)) {
    const error = new Error('Estado de cita no válido.');
    error.status = 400;
    throw error;
  }
  const { rows } = await pool.query(
    `UPDATE citas SET estado = $1 WHERE id = $2 AND empresa_id = $3 RETURNING *`,
    [nuevoEstado, id, empresa_id]
  );
  if (rows.length === 0) {
    const error = new Error('Cita no encontrada.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function listarBarberosPorSucursal(sucursal_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, r.clave AS rol, u.disponible
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.sucursal_id = $1 AND u.empresa_id = $2 AND r.clave = ANY($3) AND u.activo = true
     ORDER BY u.nombre ASC`,
    [sucursal_id, empresa_id, ROLES_CON_AGENDA]
  );
  return rows;
}

async function cambiarDisponibilidad(usuario_id, empresa_id, disponible) {
  const { rows } = await pool.query(
    `UPDATE usuarios u SET disponible = $1
     FROM roles r
     WHERE u.rol_id = r.id AND u.id = $2 AND u.empresa_id = $3 AND r.clave = ANY($4)
     RETURNING u.id, u.nombre, u.sucursal_id, u.disponible`,
    [disponible, usuario_id, empresa_id, ROLES_CON_AGENDA]
  );
  if (rows.length === 0) {
    const error = new Error('No se pudo actualizar la disponibilidad.');
    error.status = 404;
    throw error;
  }
  return rows[0];
}

async function crearBloqueo({ sucursal_id, usuario_id, fecha_hora_inicio, fecha_hora_fin, motivo, empresa_id }) {
  const inicio = new Date(fecha_hora_inicio);
  const fin = new Date(fecha_hora_fin);

  if (isNaN(inicio.getTime()) || isNaN(fin.getTime()) || fin <= inicio) {
    const error = new Error('El rango de horario del bloqueo no es válido.');
    error.status = 400;
    throw error;
  }

  const traslapadaConCita = await existeTraslape(usuario_id, empresa_id, inicio, fin);
  if (traslapadaConCita) {
    const error = new Error('Ya tienes una cita agendada en ese horario.');
    error.status = 409;
    throw error;
  }

  const { rows } = await pool.query(
    `INSERT INTO bloqueos_agenda (sucursal_id, usuario_id, fecha_hora_inicio, fecha_hora_fin, motivo, empresa_id)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [sucursal_id, usuario_id, inicio, fin, motivo || null, empresa_id]
  );
  return rows[0];
}

async function listarBloqueosPorUsuario(usuario_id, empresa_id, desde, hasta) {
  const params = [usuario_id, empresa_id];
  let query = `SELECT * FROM bloqueos_agenda WHERE usuario_id = $1 AND empresa_id = $2`;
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

// Mueve una cita (fecha/hora y opcionalmente quien atiende). Solo personal.
// Personal puede agendar con poca anticipación, pero nunca en el pasado.
async function reprogramarCita({ id, empresa_id, fecha_hora_inicio, barbero_id = null, solicitante }) {
  if (!fecha_hora_inicio) throw crearErrorCita('Indica la nueva fecha y hora.', 400);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT c.*,
              to_char(c.fecha_hora_inicio, 'YYYY-MM-DD"T"HH24:MI:SS') AS inicio_local,
              GREATEST(1, ROUND(EXTRACT(EPOCH FROM (c.fecha_hora_fin - c.fecha_hora_inicio)) / 60))::int AS duracion_cita
       FROM citas c
       WHERE c.id = $1 AND c.empresa_id = $2
       FOR UPDATE`,
      [id, empresa_id]
    );
    const actual = rows[0];
    if (!actual) throw crearErrorCita('Cita no encontrada.', 404);
    if (!ESTADOS_REPROGRAMABLES.includes(actual.estado)) {
      throw crearErrorCita('Solo se pueden mover citas pendientes o confirmadas.', 400);
    }

    const rol = solicitante?.rol;
    if (rol === 'barbero') {
      if (Number(actual.barbero_id) !== Number(solicitante.id)) throw crearErrorCita('No tienes permiso sobre esta cita.', 403);
      if (barbero_id && Number(barbero_id) !== Number(solicitante.id)) throw crearErrorCita('No puedes asignar la cita a otra persona.', 403);
    }
    if ((rol === 'gerente' || rol === 'jefe') && Number(actual.sucursal_id) !== Number(solicitante.sucursal_id)) {
      throw crearErrorCita('Solo puedes mover citas de tu sucursal.', 403);
    }

    const nuevoBarberoId = barbero_id ? Number(barbero_id) : Number(actual.barbero_id);
    if (nuevoBarberoId !== Number(actual.barbero_id)) {
      await obtenerBarberoValido(nuevoBarberoId, actual.sucursal_id, empresa_id);
    }

    const local = await validarFechaHoraCita({
      fecha_hora_inicio, empresa_id, sucursal_id: actual.sucursal_id, es_cliente: false,
    });
    const inicio = local.texto;
    const fin = sumarMinutosATexto(inicio, actual.duracion_cita);

    if (inicio === actual.inicio_local.replace('T', ' ') && nuevoBarberoId === Number(actual.barbero_id)) {
      throw crearErrorCita('La cita ya está en ese horario.', 400);
    }

    // Candado por atendiente dentro de la transacción (evita doble reserva simultánea al mover).
    await client.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', [empresa_id, nuevoBarberoId]);

    if (await existeTraslape(nuevoBarberoId, empresa_id, inicio, fin, actual.id, client)) {
      throw crearErrorCita('El atendiente ya tiene una cita en ese horario. Elige otro horario.', 409);
    }
    if (await existeTraslapeBloqueo(nuevoBarberoId, empresa_id, inicio, fin, client)) {
      throw crearErrorCita('El atendiente marcó ese horario como ocupado. Elige otro horario.', 409);
    }

    const actualizada = await client.query(
      `UPDATE citas
       SET fecha_hora_inicio = $1, fecha_hora_fin = $2, barbero_id = $3,
           recordatorio_enviado_en = NULL, reprogramada_en = NOW(),
           reprogramaciones = reprogramaciones + 1
       WHERE id = $4 AND empresa_id = $5
       RETURNING *`,
      [inicio, fin, nuevoBarberoId, actual.id, empresa_id]
    );

    await client.query('COMMIT');
    return {
      cita: actualizada.rows[0],
      anterior: { inicio_local: actual.inicio_local, barbero_id: actual.barbero_id },
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function eliminarBloqueo(id, usuario_id, empresa_id) {
  const { rows } = await pool.query(
    `DELETE FROM bloqueos_agenda WHERE id = $1 AND usuario_id = $2 AND empresa_id = $3 RETURNING *`,
    [id, usuario_id, empresa_id]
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
  reprogramarCita,
};