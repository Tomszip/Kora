// Rutas de usuarios.
//
//   GET    /api/usuarios/buscar?q=   → buscar con quién compartir   (cualquier usuario logueado)
//   GET    /api/usuarios             → listar                       (admin)
//   GET    /api/usuarios/:id         → obtener uno                  (admin)
//   POST   /api/usuarios             → crear                        (admin)
//   PUT    /api/usuarios/:id         → actualizar                   (admin)
//   DELETE /api/usuarios/:id         → eliminar                     (admin)
const { Router } = require('express');
const controlador = require('../controllers/usuarios.controller');
const { requerirAutenticacion, requerirAdmin } = require('../middlewares/autenticacion');
const validarId = require('../middlewares/validarId');

const router = Router();

router.use(requerirAutenticacion);

// /buscar va ANTES que /:id: Express prueba las rutas en orden y "buscar" encajaría como un :id.
router.get('/buscar', controlador.buscar);

// De acá para abajo, solo admin. Un router.use en el medio del archivo afecta solo a las rutas
// declaradas después: la búsqueda de arriba sigue abierta a cualquier usuario logueado.
router.use(requerirAdmin);

router.get('/', controlador.listar);
router.get('/:id', validarId, controlador.obtener);
router.post('/', controlador.crear);
router.put('/:id', validarId, controlador.actualizar);
router.delete('/:id', validarId, controlador.eliminar);

module.exports = router;
