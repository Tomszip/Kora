// Junta los routers de cada módulo bajo un prefijo. Cada módulo nuevo (clientes, contenidos...)
// se agrega con una línea acá.
const { Router } = require('express');
const authRoutes = require('./auth.routes');

const router = Router();

router.use('/auth', authRoutes);

module.exports = router;
