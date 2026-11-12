const { Router } = require('express');
const controlador = require('../controllers/usuarios.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');

const router = Router();

router.use(requerirAutenticacion);

router.get('/buscar', controlador.buscar);

module.exports = router;
