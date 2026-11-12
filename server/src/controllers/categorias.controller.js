// Categorías. Por ahora solo la lista, que necesita el selector al subir un contenido; crear,
// editar y borrar (solo admin) se suman con el módulo de administración.
const { Categoria } = require('../models');

// GET /api/categorias — cualquier usuario logueado.
async function listar(req, res) {
  const categorias = await Categoria.findAll({ order: [['nombre', 'ASC']] });
  res.json(categorias.map((c) => ({ id: c.id, nombre: c.nombre, descripcion: c.descripcion })));
}

module.exports = { listar };
