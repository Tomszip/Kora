// Configuración del sitio.
//
//   GET /api/configuracion   → nombre del sitio y tema por defecto   (PÚBLICA, sin token)
//   PUT /api/configuracion   → cambiarlos                            (admin)
const { Router } = require('express');
const controlador = require('../controllers/configuracion.controller');
const { requerirAutenticacion, requerirAdmin } = require('../middlewares/autenticacion');

const router = Router();

// La única ruta de la API que no pide sesión además del login y el registro: la pantalla de login
// ya necesita saber el nombre del sitio y con qué tema dibujarse.
router.get('/', controlador.obtener);
router.put('/', requerirAutenticacion, requerirAdmin, controlador.actualizar);

module.exports = router;
