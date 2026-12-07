// GET /api/dashboard → métricas, actividad reciente y últimos archivos del usuario logueado.
const { Router } = require('express');
const controlador = require('../controllers/dashboard.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');

const router = Router();

router.get('/', requerirAutenticacion, controlador.obtener);

module.exports = router;
