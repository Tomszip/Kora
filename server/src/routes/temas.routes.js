// Temas (estilos visuales).
//
//   GET /api/temas       → lista de temas                         (cualquier usuario logueado)
//   GET /api/temas/mio   → el tema que ve el usuario               (cualquier usuario logueado)
//   PUT /api/temas/mio   → elegir el propio (null = el del sitio)  (cualquier usuario logueado)
const { Router } = require('express');
const controlador = require('../controllers/configuracion.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');

const router = Router();

router.use(requerirAutenticacion);

router.get('/', controlador.listarTemas);
router.get('/mio', controlador.obtenerMiTema);
router.put('/mio', controlador.elegirMiTema);

module.exports = router;
