// Junta los routers de cada módulo bajo un prefijo. Cada módulo nuevo (clientes, contenidos...)
// se agrega con una línea acá.
const { Router } = require('express');
const authRoutes = require('./auth.routes');
const clientesRoutes = require('./clientes.routes');
const contenidosRoutes = require('./contenidos.routes');
const usuariosRoutes = require('./usuarios.routes');
const categoriasRoutes = require('./categorias.routes');
const conversacionesRoutes = require('./conversaciones.routes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/clientes', clientesRoutes);
router.use('/contenidos', contenidosRoutes);
router.use('/usuarios', usuariosRoutes);
router.use('/categorias', categoriasRoutes);
router.use('/conversaciones', conversacionesRoutes);

module.exports = router;
