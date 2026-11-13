// Rutas de conversaciones. Los mensajes son un recurso "hijo" de la conversación, por eso van
// anidados en la URL: /conversaciones/7/mensajes son los mensajes de la conversación 7.
// En PW1 el id iba como ?conversacionId=7 o dentro del cuerpo.
//
//   GET   /api/conversaciones                 → listar (con último mensaje)
//   POST  /api/conversaciones                 → abrir con un cliente (o devolver la existente)
//   GET   /api/conversaciones/:id             → obtener una
//   PATCH /api/conversaciones/:id/estado      → cambiar estado (nuevo / en-curso / cerrado)
//   GET   /api/conversaciones/:id/mensajes    → mensajes de la conversación
//   POST  /api/conversaciones/:id/mensajes    → enviar un mensaje
const { Router } = require('express');
const controlador = require('../controllers/conversaciones.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');
const validarId = require('../middlewares/validarId');

const router = Router();

router.use(requerirAutenticacion);

router.get('/', controlador.listar);
router.post('/', controlador.crear);
router.get('/:id', validarId, controlador.obtener);
router.patch('/:id/estado', validarId, controlador.cambiarEstado);
router.get('/:id/mensajes', validarId, controlador.listarMensajes);
router.post('/:id/mensajes', validarId, controlador.enviarMensaje);

module.exports = router;
