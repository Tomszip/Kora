// Rutas de categorías.
//
//   GET    /api/categorias        → listar        (cualquier usuario logueado)
//   POST   /api/categorias        → crear         (admin)
//   PUT    /api/categorias/:id    → actualizar    (admin)
//   DELETE /api/categorias/:id    → eliminar      (admin)
const { Router } = require('express');
const controlador = require('../controllers/categorias.controller');
const { requerirAutenticacion, requerirAdmin } = require('../middlewares/autenticacion');
const validarId = require('../middlewares/validarId');

const router = Router();

router.use(requerirAutenticacion);

router.get('/', controlador.listar);
// Acá el admin se pide ruta por ruta (se puede encadenar más de un middleware en la misma ruta).
router.post('/', requerirAdmin, controlador.crear);
router.put('/:id', requerirAdmin, validarId, controlador.actualizar);
router.delete('/:id', requerirAdmin, validarId, controlador.eliminar);

module.exports = router;
