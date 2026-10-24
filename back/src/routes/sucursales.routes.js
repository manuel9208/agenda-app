const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const ctrl = require('../controllers/sucursales.controller');

// Nueva: pública, sin sesión — usada en el Home del cliente para el selector de sucursal
router.get('/publico', ctrl.listarPublico);

// Cualquier usuario autenticado puede VER las sucursales (ej. para selects)
router.get('/', verificarToken, ctrl.listar);

// Solo admin (y adminglobal, que siempre pasa) puede crear/editar sucursales
router.post('/', verificarToken, verificarRol(['admin']), ctrl.crear);
router.put('/:id', verificarToken, verificarRol(['admin']), ctrl.actualizar);
router.patch('/:id/estado', verificarToken, verificarRol(['admin']), ctrl.cambiarEstado);

module.exports = router;