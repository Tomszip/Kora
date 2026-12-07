// GET /api/busqueda?q= → búsqueda global de la barra superior.
const { Router } = require('express');
const controlador = require('../controllers/busqueda.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');

const router = Router();

router.get('/', requerirAutenticacion, controlador.buscar);

module.exports = router;
