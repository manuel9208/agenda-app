const express = require('express');
const router = express.Router();
const bloqueosController = require('../controllers/bloqueos.controller');
const verificarToken = require('../middlewares/verificarToken');

router.post('/', verificarToken, bloqueosController.crearBloqueo);
router.get('/mios', verificarToken, bloqueosController.listarMisBloqueos);
router.delete('/:id', verificarToken, bloqueosController.eliminarBloqueo);

module.exports = router;