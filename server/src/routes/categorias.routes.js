const { Router } = require('express');
const controlador = require('../controllers/categorias.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');

const router = Router();

router.use(requerirAutenticacion);

router.get('/', controlador.listar);

module.exports = router;
