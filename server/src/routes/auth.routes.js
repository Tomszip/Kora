// Las rutas solo conectan "método + URL" con middlewares y controlador; la lógica vive en el
// controlador. Mirando este archivo se ve de un vistazo qué ofrece el módulo y qué exige cada cosa.
const { Router } = require('express');
const { login, registro, yo, actualizarPerfil } = require('../controllers/auth.controller');
const { requerirAutenticacion } = require('../middlewares/autenticacion');
const { limiteLogin, limitePerfil } = require('../middlewares/limites');

const router = Router();

// El límite va antes del controlador: los pedidos de más se cortan sin llegar a la base.
router.post('/login', limiteLogin, login);
router.post('/registro', registro);
router.get('/yo', requerirAutenticacion, yo);
router.put('/perfil', requerirAutenticacion, limitePerfil, actualizarPerfil);

module.exports = router;
