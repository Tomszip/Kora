// Búsqueda global de la barra superior. Busca solo en lo que el usuario puede ver: sus clientes,
// sus contenidos y los que le compartieron. Si es admin, también en los usuarios del sistema.
const { Op } = require('sequelize');
const { Cliente, Contenido, ContenidoCompartido, Usuario } = require('../models');
const { texto, patronLike } = require('../utils/validacion');

// GET /api/busqueda?q=ana
async function buscar(req, res) {
  const termino = texto(req.query.q);
  // Con menos de 2 caracteres cualquier búsqueda devuelve medio sistema: no vale la pena.
  if (termino.length < 2) {
    return res.json({ resultados: [] });
  }

  const patron = { [Op.like]: patronLike(termino) };
  const usuarioId = req.usuario.id;
  const esAdmin = req.usuario.rol === 'admin';

  const [clientes, contenidos, compartidos, usuarios] = await Promise.all([
    Cliente.findAll({
      where: { usuarioId, [Op.or]: [{ nombre: patron }, { empresa: patron }, { email: patron }] },
      attributes: ['id', 'nombre', 'empresa', 'email'],
      order: [['nombre', 'ASC']],
      limit: 5,
    }),
    Contenido.findAll({
      where: { usuarioId, estado: 'visible', [Op.or]: [{ titulo: patron }, { texto: patron }] },
      attributes: ['id', 'titulo', 'tipo'],
      order: [['fechaCreacion', 'DESC']],
      limit: 5,
    }),
    ContenidoCompartido.findAll({
      where: { usuarioId },
      attributes: ['fechaCompartido'],
      include: [{
        model: Contenido,
        as: 'contenido',
        where: { estado: 'visible', titulo: patron },
        attributes: ['id', 'titulo'],
        include: [{ model: Usuario, as: 'autor', attributes: ['nombre'] }],
      }],
      order: [['fechaCompartido', 'DESC']],
      limit: 3,
    }),
    // Un usuario común no puede listar usuarios, ni siquiera desde el buscador. Promise.resolve([])
    // ocupa el lugar de la consulta que no se hace, para que el array de resultados no se corra.
    esAdmin
      ? Usuario.findAll({
          where: { [Op.or]: [{ nombre: patron }, { email: patron }] },
          attributes: ['id', 'nombre', 'email'],
          order: [['nombre', 'ASC']],
          limit: 4,
        })
      : Promise.resolve([]),
  ]);

  // Cada resultado dice qué es (tipo) y su id; a qué pantalla lleva y con qué ícono lo decide React.
  const resultados = [
    ...clientes.map((c) => ({ tipo: 'cliente', id: c.id, titulo: c.nombre, detalle: c.empresa || c.email })),
    ...contenidos.map((c) => ({ tipo: 'contenido', id: c.id, titulo: c.titulo, detalle: c.tipo })),
    ...compartidos.map((r) => ({
      tipo: 'compartido',
      id: r.contenido.id,
      titulo: r.contenido.titulo,
      detalle: r.contenido.autor.nombre,
    })),
    ...usuarios.map((u) => ({ tipo: 'usuario', id: u.id, titulo: u.nombre, detalle: u.email })),
  ];
  res.json({ resultados });
}

module.exports = { buscar };
