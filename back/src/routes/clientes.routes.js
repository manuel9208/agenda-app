const express = require('express');
const router = express.Router();
const clientesController = require('../controllers/clientes.controller');
const verificarToken = require('../middlewares/verificarToken');

// Rutas públicas (sin login)
router.post('/registro', clientesController.registrar);
router.post('/login', clientesController.login);

// Rutas protegidas (requieren JWT de cliente)
router.get('/perfil', verificarToken, clientesController.obtenerPerfil);
router.put('/perfil', verificarToken, clientesController.actualizarPerfil);
router.put('/password', verificarToken, clientesController.cambiarPassword);

module.exports = router;