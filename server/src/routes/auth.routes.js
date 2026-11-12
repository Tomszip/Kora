// Las rutas solo conectan "método + URL" con middlewares y controlador; la lógica vive en el
// controlador. Mirando este archivo se ve de un vistazo qué ofrece el módulo y qué exige cada cosa.
const { Router } = require('express');
const { login, registro, yo } = require('../controllers/auth.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');

const router = Router();

router.post('/login', login);
router.post('/registro', registro);
router.get('/yo', requerirAutenticacion, yo);

module.exports = router;
