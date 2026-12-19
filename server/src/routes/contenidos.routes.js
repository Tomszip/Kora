// Rutas de contenidos.
//
//   GET    /api/contenidos                          → mis contenidos
//   POST   /api/contenidos                          → subir (formulario multipart con "archivo")
//   DELETE /api/contenidos/:id                      → borrar (autor o admin)
//   POST   /api/contenidos/:id/compartir            → compartir con usuarios
//   DELETE /api/contenidos/:id/compartir/:usuarioId → dejar de compartir con una persona
//   GET    /api/contenidos/:id/archivo              → ver/descargar el archivo (con permisos)
//   GET    /api/contenidos/compartidos              → compartidos conmigo
//   GET    /api/contenidos/compartidos/no-leidos    → contador de la campana
//   PATCH  /api/contenidos/compartidos/leidos       → apagar la campana
//   GET    /api/contenidos/todos                    → moderación (admin)
//   PATCH  /api/contenidos/:id/estado               → ocultar / mostrar (admin)
const { Router } = require('express');
const controlador = require('../controllers/contenidos.controller');
const { requerirAutenticacion, requerirAdmin } = require('../middlewares/autenticacion');
const validarId = require('../middlewares/validarId');
const subirArchivo = require('../middlewares/subirArchivo');
const validarContenido = require('../middlewares/validarContenido');

const router = Router();

router.use(requerirAutenticacion);

// Las rutas con nombre fijo ("compartidos", "todos") van antes que las de "/:id"; si no, Express
// intentaría tratar "compartidos" como si fuera un id.
router.get('/compartidos', controlador.listarCompartidosConmigo);
router.get('/compartidos/no-leidos', controlador.noLeidos);
router.patch('/compartidos/leidos', controlador.marcarLeidos);
router.get('/todos', requerirAdmin, controlador.listarTodos);

router.get('/', controlador.listarMios);
// Orden: primero autenticación (arriba), después multer lee el formulario, después se valida.
router.post('/', subirArchivo, validarContenido, controlador.crear);
router.delete('/:id', validarId, controlador.eliminar);
router.post('/:id/compartir', validarId, controlador.compartir);
router.delete('/:id/compartir/:usuarioId', validarId, controlador.dejarDeCompartir);
router.get('/:id/archivo', validarId, controlador.descargarArchivo);
router.patch('/:id/estado', validarId, requerirAdmin, controlador.cambiarEstado);

module.exports = router;
