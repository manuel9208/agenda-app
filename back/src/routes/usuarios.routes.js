const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const ctrl = require('../controllers/usuarios.controller');

router.get('/', verificarToken, verificarRol(['admin', 'gerente']), ctrl.listar);
router.post('/', verificarToken, verificarRol(['admin', 'gerente']), ctrl.crear);
router.put('/:id', verificarToken, verificarRol(['admin', 'gerente']), ctrl.actualizar);
router.patch('/:id/estado', verificarToken, verificarRol(['admin', 'gerente']), ctrl.cambiarEstado);
router.patch('/:id/password', verificarToken, verificarRol(['admin', 'gerente']), ctrl.resetearPassword);
router.patch('/:id/pin', verificarToken, ctrl.establecerPin);

module.exports = router;