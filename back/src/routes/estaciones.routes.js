const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const ctrl = require('../controllers/estaciones.controller');

router.get('/', verificarToken, verificarRol(['admin', 'gerente']), ctrl.listar);
router.post('/', verificarToken, verificarRol(['admin', 'gerente']), ctrl.crear);
router.patch('/:id/regenerar-token', verificarToken, verificarRol(['admin', 'gerente']), ctrl.regenerarToken);
router.patch('/:id/estado', verificarToken, verificarRol(['admin', 'gerente']), ctrl.cambiarEstado);

module.exports = router;