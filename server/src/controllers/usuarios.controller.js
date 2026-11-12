// Usuarios. Por ahora solo la búsqueda que usa el panel de compartir; el ABM del admin se suma
// con el módulo de administración.
const { Op } = require('sequelize');
const { Usuario } = require('../models');
const { texto } = require('../utils/validacion');

// GET /api/usuarios/buscar?q=ana — cualquier usuario logueado, para elegir con quién compartir.
async function buscar(req, res) {
  const termino = texto(req.query.q);
  // Con menos de 2 letras devolvería media base: no se busca.
  if (termino.length < 2) {
    return res.json([]);
  }

  // Los comodines de LIKE (% y _) que escriba el usuario se escapan para que se busquen como
  // texto. El valor igual viaja como parámetro: Sequelize nunca lo pega en el SQL.
  const patron = `%${termino.slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`;

  const usuarios = await Usuario.findAll({
    where: {
      [Op.or]: [{ nombre: { [Op.like]: patron } }, { email: { [Op.like]: patron } }],
      // No tiene sentido compartir con uno mismo ni con una cuenta desactivada.
      id: { [Op.ne]: req.usuario.id },
      estado: 'activo',
    },
    attributes: ['id', 'nombre', 'email'],
    order: [['nombre', 'ASC']],
    limit: 10,
  });
  res.json(usuarios.map((u) => ({ id: u.id, nombre: u.nombre, email: u.email })));
}

module.exports = { buscar };
