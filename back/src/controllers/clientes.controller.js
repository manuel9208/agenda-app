const clientesService = require('../services/clientes.service');
const bcrypt = require('bcryptjs');
const generarToken = require('../utils/generarToken');

async function registrar(req, res) {
  try {
    const { nombre, telefono, correo, password, fecha_nacimiento } = req.body;
    const cliente = await clientesService.registrarCliente({ nombre, telefono, correo, password, fecha_nacimiento });

    const token = generarToken({ id: cliente.id, tipo: 'cliente', nombre: cliente.nombre });

    res.status(201).json({ cliente, token });
  } catch (error) {
    console.error('Error al registrar cliente:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al registrar cliente.' });
  }
}

async function login(req, res) {
  try {
    const { telefono, password } = req.body;
    if (!telefono || !password) {
      return res.status(400).json({ error: 'Teléfono y contraseña son obligatorios.' });
    }

    const cliente = await clientesService.obtenerClientePorTelefono(telefono);
    if (!cliente || !cliente.activo) {
      return res.status(401).json({ error: 'Teléfono o contraseña incorrectos.' });
    }

    const coincide = await bcrypt.compare(password, cliente.password_hash);
    if (!coincide) {
      return res.status(401).json({ error: 'Teléfono o contraseña incorrectos.' });
    }

    const token = generarToken({ id: cliente.id, tipo: 'cliente', nombre: cliente.nombre });

    res.json({
      token,
      cliente: {
        id: cliente.id,
        nombre: cliente.nombre,
        telefono: cliente.telefono,
        correo: cliente.correo,
        puntos: cliente.puntos,
      },
    });
  } catch (error) {
    console.error('Error en login de cliente:', error.message);
    res.status(500).json({ error: 'Error del servidor al iniciar sesión.' });
  }
}

async function obtenerPerfil(req, res) {
  try {
    const cliente = await clientesService.obtenerClientePorId(req.usuario.id);
    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json({ cliente });
  } catch (error) {
    console.error('Error al obtener perfil de cliente:', error.message);
    res.status(500).json({ error: 'Error del servidor.' });
  }
}

async function actualizarPerfil(req, res) {
  try {
    const { nombre, correo } = req.body;
    const cliente = await clientesService.actualizarPerfil(req.usuario.id, { nombre, correo });
    res.json({ cliente });
  } catch (error) {
    console.error('Error al actualizar perfil:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error del servidor.' });
  }
}

async function cambiarPassword(req, res) {
  try {
    const { passwordActual, passwordNueva } = req.body;
    await clientesService.cambiarPassword(req.usuario.id, passwordActual, passwordNueva);
    res.json({ mensaje: 'Contraseña actualizada correctamente.' });
  } catch (error) {
    console.error('Error al cambiar contraseña:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error del servidor.' });
  }
}

module.exports = {
  registrar,
  login,
  obtenerPerfil,
  actualizarPerfil,
  cambiarPassword,
};