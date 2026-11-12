// Rutas REST de clientes: la URL nombra el recurso y el método HTTP dice qué hacer con él. En PW1
// eran cinco archivos (listar.php, crear.php...) y todo iba por POST con el id en el cuerpo.
//
//   GET    /api/clientes       → listar
//   GET    /api/clientes/:id   → obtener uno
//   POST   /api/clientes       → crear
//   PUT    /api/clientes/:id   → actualizar
//   DELETE /api/clientes/:id   → eliminar
const { Router } = require('express');
const controlador = require('../controllers/clientes.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');
const validarId = require('../middlewares/validarId');
const validarCliente = require('../middlewares/validarCliente');

const router = Router();

// router.use aplica el middleware a todas las rutas de este archivo: no hay forma de tocar
// clientes sin haber iniciado sesión, y no se puede olvidar en una ruta nueva.
router.use(requerirAutenticacion);

router.get('/', controlador.listar);
router.get('/:id', validarId, controlador.obtener);
router.post('/', validarCliente, controlador.crear);
router.put('/:id', validarId, validarCliente, controlador.actualizar);
router.delete('/:id', validarId, controlador.eliminar);

module.exports = router;
