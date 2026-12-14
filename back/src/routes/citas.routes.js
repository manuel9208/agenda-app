const express = require('express');
const router = express.Router();
const citasController = require('../controllers/citas.controller');
const verificarToken = require('../middlewares/verificarToken');

router.get('/barberos/:sucursal_id', verificarToken, citasController.listarBarberosPorSucursal);

router.post('/', verificarToken, citasController.crearCita);
router.get('/mias', verificarToken, citasController.listarMisCitas);
router.get('/sucursal/:sucursal_id', verificarToken, citasController.listarCitasPorSucursal);
router.get('/agenda', verificarToken, citasController.listarAgendaGeneral);
router.put('/:id/estado', verificarToken, citasController.cambiarEstadoCita);
router.put('/:id/reprogramar', verificarToken, citasController.reprogramarCita);
router.put('/disponibilidad/toggle', verificarToken, citasController.cambiarDisponibilidad);

module.exports = router;