const usuariosService = require('../services/usuarios.service');
const { getIO } = require('../sockets/index');

function manejarErroresNegocio(error, res) {
  const mapa = {
    ROL_NO_PERMITIDO: { status: 403, mensaje: 'El rol seleccionado no es válido' },
    ROL_INVALIDO: { status: 403, mensaje: 'El rol seleccionado no es válido' },
    JERARQUIA_INSUFICIENTE: { status: 403, mensaje: 'No tienes autoridad suficiente para realizar esta acción sobre este usuario' },
    SUCURSAL_REQUERIDA: { status: 400, mensaje: 'Debes seleccionar una sucursal' },
    SUCURSAL_INVALIDA: { status: 400, mensaje: 'La sucursal seleccionada no pertenece a tu empresa' },
    PERMISOS_NO_AUTORIZADOS: { status: 403, mensaje: 'No puedes otorgar permisos que tú mismo no posees' },
  };

  const definido = mapa[error.message];
  if (definido) {
    return res.status(definido.status).json({ error: definido.mensaje });
  }
  return null;
}

async function listar(req, res) {
  try {
    const { sucursal_id } = req.query;

    const esAdminGlobal = req.usuario.rol === 'adminglobal' || req.usuario.permisos?._total === true;
    const filtroSucursal = (esAdminGlobal || req.usuario.rol === 'admin') ? sucursal_id : req.usuario.sucursal_id;

    const empleados = await usuariosService.listarEmpleados({
      sucursal_id: filtroSucursal,
      empresa_id: req.usuario.empresa_id,
    });
    res.json(empleados);
  } catch (error) {
    console.error('❌ Error al listar empleados:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function crear(req, res) {
  try {
    const { nombre, telefono, usuario_login, password, rol_clave, sucursal_id, permisos } = req.body;

    if (!nombre?.trim() || !telefono?.trim() || !password || !rol_clave) {
      return res.status(400).json({ error: 'Nombre, teléfono, contraseña y rol son obligatorios' });
    }

    if (telefono.trim().length < 10) {
      return res.status(400).json({ error: 'El teléfono debe tener al menos 10 dígitos' });
    }

    const yaExiste = await usuariosService.existeTelefono(telefono.trim(), req.usuario.empresa_id);
    if (yaExiste) {
      return res.status(409).json({ error: 'Ese número de teléfono ya está registrado en el sistema' });
    }

    const nuevoEmpleado = await usuariosService.crearEmpleado({
      nombre: nombre.trim(),
      telefono: telefono.trim(),
      usuario_login: usuario_login?.trim(),
      password,
      rol_clave,
      sucursal_id: sucursal_id || null,
      foto_url: req.body.foto_url,
      permisos
    }, req.usuario);

    if (nuevoEmpleado.sucursal_id) {
      getIO().to(`sucursal_${nuevoEmpleado.sucursal_id}`).emit('empleado_actualizado', { tipo: 'creado', empleado: nuevoEmpleado });
    } else {
      getIO().emit('empleado_actualizado', { tipo: 'creado', empleado: nuevoEmpleado });
    }

    res.status(201).json(nuevoEmpleado);
  } catch (error) {
    const manejado = manejarErroresNegocio(error, res);
    if (manejado) return manejado;

    console.error('❌ Error al crear empleado:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function actualizar(req, res) {
  try {
    const { id } = req.params;
    const { nombre, usuario_login, sucursal_id, foto_url, permisos } = req.body;

    if (!nombre?.trim()) {
      return res.status(400).json({ error: 'El nombre es obligatorio' });
    }

    const actualizado = await usuariosService.actualizarEmpleado(
      id,
      { nombre, usuario_login, sucursal_id, foto_url, permisos },
      req.usuario
    );
    if (!actualizado) return res.status(404).json({ error: 'Empleado no encontrado' });

    getIO().emit('empleado_actualizado', { tipo: 'editado', empleado: actualizado });

    res.json(actualizado);
  } catch (error) {
    const manejado = manejarErroresNegocio(error, res);
    if (manejado) return manejado;

    console.error('❌ Error al actualizar empleado:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function cambiarEstado(req, res) {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    const actualizado = await usuariosService.cambiarEstado(id, activo, req.usuario);
    if (!actualizado) return res.status(404).json({ error: 'Empleado no encontrado' });

    getIO().emit('empleado_actualizado', { tipo: 'estado', empleado: actualizado });

    res.json(actualizado);
  } catch (error) {
    const manejado = manejarErroresNegocio(error, res);
    if (manejado) return manejado;

    console.error('❌ Error al cambiar estado del empleado:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function resetearPassword(req, res) {
  try {
    const { id } = req.params;
    const { nuevaPassword } = req.body;

    if (!nuevaPassword || nuevaPassword.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    const resultado = await usuariosService.resetearPassword(id, nuevaPassword, req.usuario);
    if (!resultado) return res.status(404).json({ error: 'Empleado no encontrado' });

    res.json({ ok: true, mensaje: 'Contraseña actualizada correctamente' });
  } catch (error) {
    const manejado = manejarErroresNegocio(error, res);
    if (manejado) return manejado;

    console.error('❌ Error al resetear contraseña:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function establecerPin(req, res) {
  try {
    const { id } = req.params;
    const { pin } = req.body;

    if (!pin) {
      return res.status(400).json({ error: 'El PIN es obligatorio' });
    }

    await usuariosService.establecerPin(id, pin, req.usuario);
    res.json({ ok: true, mensaje: 'PIN configurado correctamente' });
  } catch (error) {
    if (error.message === 'PIN_INVALIDO') {
      return res.status(400).json({ error: 'El PIN debe tener entre 4 y 6 dígitos numéricos' });
    }
    if (error.message === 'JERARQUIA_INSUFICIENTE') {
      return res.status(403).json({ error: 'No tienes autoridad para configurar el PIN de este usuario' });
    }
    if (error.message === 'USUARIO_NO_ENCONTRADO') {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }
    console.error('❌ Error al establecer PIN:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { listar, crear, actualizar, cambiarEstado, resetearPassword, establecerPin };