const citasService = require('../services/citas.service');
const { getIO } = require('../sockets/index');

function esCliente(req) {
  return req.usuario && req.usuario.tipo === 'cliente';
}

async function crearCita(req, res) {
  try {
    const { sucursal_id, barbero_id, servicio_id, fecha_hora_inicio, notas } = req.body;
    let { cliente_id } = req.body;
    let creado_por_usuario_id = null;

    if (esCliente(req)) {
      cliente_id = req.usuario.id;
    } else {
      creado_por_usuario_id = req.usuario.id;
      if (!cliente_id) {
        return res.status(400).json({ error: 'Debes indicar el cliente para el cual se agenda la cita.' });
      }
    }

    const cita = await citasService.crearCita({
      sucursal_id, cliente_id, barbero_id, servicio_id, fecha_hora_inicio, notas, creado_por_usuario_id,
    });

    getIO().emit('cita:nueva', cita);

    res.status(201).json({ cita });
  } catch (error) {
    console.error('Error al crear cita:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al crear la cita.' });
  }
}

async function listarMisCitas(req, res) {
  try {
    if (esCliente(req)) {
      const citas = await citasService.listarCitasPorCliente(req.usuario.id);
      return res.json({ citas });
    }

    const { desde, hasta } = req.query;
    const citas = await citasService.listarCitasPorBarbero(req.usuario.id, desde, hasta);
    res.json({ citas });
  } catch (error) {
    console.error('Error al listar mis citas:', error.message);
    res.status(500).json({ error: 'Error del servidor al listar las citas.' });
  }
}

async function listarCitasPorSucursal(req, res) {
  try {
    if (esCliente(req)) {
      return res.status(403).json({ error: 'No tienes permiso para ver esta información.' });
    }

    let sucursal_id = req.params.sucursal_id;
    if (req.usuario.rol === 'gerente') {
      sucursal_id = req.usuario.sucursal_id;
    }

    const { desde, hasta, barbero_id, rol } = req.query;

    const citas = await citasService.listarCitasPorSucursal(
      sucursal_id,
      desde,
      hasta,
      { id: req.usuario.id, rol: req.usuario.rol },
      { barbero_id: barbero_id || null, rol: rol || null }
    );
    res.json({ citas });
  } catch (error) {
    console.error('Error al listar agenda de sucursal:', error.message);
    res.status(500).json({ error: 'Error del servidor al listar la agenda.' });
  }
}

async function listarAgendaGeneral(req, res) {
  try {
    if (esCliente(req)) {
      return res.status(403).json({ error: 'No tienes permiso para ver esta información.' });
    }

    let sucursal_ids = null;
    if (req.usuario.rol === 'gerente') {
      sucursal_ids = req.usuario.sucursal_id ? [Number(req.usuario.sucursal_id)] : null;
    } else if (req.query.sucursal_ids && req.query.sucursal_ids !== 'todas') {
      sucursal_ids = req.query.sucursal_ids
        .split(',')
        .map(Number)
        .filter((n) => !isNaN(n));
    }

    let roles = null;
    if (req.query.roles) {
      roles = req.query.roles.split(',').map((r) => r.trim()).filter(Boolean);
    }

    let barbero_ids = null;
    if (req.query.barbero_ids) {
      barbero_ids = req.query.barbero_ids
        .split(',')
        .map(Number)
        .filter((n) => !isNaN(n));
    }

    const { desde, hasta } = req.query;

    const citas = await citasService.listarAgendaGeneral({
      sucursal_ids,
      desde,
      hasta,
      solicitante: { id: req.usuario.id, rol: req.usuario.rol },
      barbero_ids,
      roles,
    });

    res.json({ citas });
  } catch (error) {
    console.error('Error al listar agenda general:', error.message);
    res.status(500).json({ error: 'Error del servidor al listar la agenda.' });
  }
}

async function cambiarEstadoCita(req, res) {
  try {
    if (esCliente(req)) {
      const cita = await citasService.obtenerCitaPorId(req.params.id);
      if (!cita || cita.cliente_id !== req.usuario.id) {
        return res.status(403).json({ error: 'No tienes permiso sobre esta cita.' });
      }
      if (req.body.estado !== 'cancelada') {
        return res.status(403).json({ error: 'Como cliente, solo puedes cancelar tu cita.' });
      }
    } else {
      if (req.usuario.rol === 'barbero') {
        const cita = await citasService.obtenerCitaPorId(req.params.id);
        if (!cita || cita.barbero_id !== req.usuario.id) {
          return res.status(403).json({ error: 'No tienes permiso sobre esta cita.' });
        }
      }
    }

    const cita = await citasService.cambiarEstadoCita(req.params.id, req.body.estado);
    getIO().emit('cita:actualizada', cita);
    res.json({ cita });
  } catch (error) {
    console.error('Error al cambiar estado de cita:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al actualizar la cita.' });
  }
}

async function listarBarberosPorSucursal(req, res) {
  try {
    const { sucursal_id } = req.params;
    const barberos = await citasService.listarBarberosPorSucursal(sucursal_id);
    res.json({ barberos });
  } catch (error) {
    console.error('Error al listar barberos:', error.message);
    res.status(500).json({ error: 'Error del servidor al listar barberos.' });
  }
}

async function cambiarDisponibilidad(req, res) {
  try {
    if (esCliente(req)) {
      return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
    }
    const { disponible } = req.body;
    const resultado = await citasService.cambiarDisponibilidad(req.usuario.id, disponible);

    getIO().emit('barbero:disponibilidad', resultado);

    res.json({ usuario: resultado });
  } catch (error) {
    console.error('Error al cambiar disponibilidad:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al cambiar disponibilidad.' });
  }
}

module.exports = {
  crearCita,
  listarMisCitas,
  listarCitasPorSucursal,
  listarAgendaGeneral,
  cambiarEstadoCita,
  listarBarberosPorSucursal,
  cambiarDisponibilidad,
};