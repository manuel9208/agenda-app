const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarPermiso } = require('../middlewares/verificarPermiso');
const uploadImagen = require('../middlewares/uploadImagen');
const uploadsController = require('../controllers/uploads.controller');

// Endpoint genérico y reutilizable para cualquier módulo que necesite
// subir una imagen a Cloudinary (hoy Catálogo, a futuro: Personal, Sucursales, etc.)
router.post(
  '/imagen',
  verificarToken,
  verificarPermiso('catalogo'),
  uploadImagen.single('imagen'),
  uploadsController.subirImagen
);

module.exports = router;