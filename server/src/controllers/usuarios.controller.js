// Usuarios: la búsqueda para compartir (cualquier usuario logueado) y el ABM del admin.
const { Op, literal } = require('sequelize');
const ErrorHttp = require('../utils/ErrorHttp');
const { Usuario, Contenido } = require('../models');
const { texto, validarNombre, validarEmail, validarContrasena } = require('../utils/validacion');
const { hashear } = require('../utils/contrasena');
const { borrarArchivo } = require('../utils/archivos');

const ROLES = ['admin', 'usuario'];
const ESTADOS = ['activo', 'inactivo'];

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

// ---------------------------------------------------------------------------------------------
// ABM del admin. Las rutas ya pasaron por requerirAdmin (ver usuarios.routes.js).
// ---------------------------------------------------------------------------------------------

// Cuántas publicaciones tiene cada usuario, para la tabla del panel. Subconsulta fija, sin datos
// del pedido (ver la explicación de literal() en conversaciones.controller.js).
const CANTIDAD_CONTENIDOS = literal(
  '(SELECT COUNT(*) FROM contenidos c WHERE c.usuario_id = `usuarios`.`id`)'
);

// Para el admin: incluye datos que el resto no ve (fechas, cantidad de publicaciones). Nunca la
// contraseña: el defaultScope del modelo ya la excluye.
function usuarioParaAdmin(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    estado: usuario.estado,
    fechaRegistro: usuario.fechaRegistro,
    ultimoAcceso: usuario.ultimoAcceso,
    cantidadContenidos: Number(usuario.get('cantidadContenidos') ?? 0),
  };
}

async function buscarUsuario(id) {
  const usuario = await Usuario.findByPk(id, {
    attributes: { include: [[CANTIDAD_CONTENIDOS, 'cantidadContenidos']] },
  });
  if (!usuario) {
    throw new ErrorHttp(404, 'Usuario no encontrado.');
  }
  return usuario;
}

// Rol y estado llegan como texto libre; se normalizan y se validan contra la lista permitida.
function leerOpcion(valor, permitidos, nombreCampo) {
  const limpio = texto(valor).toLowerCase();
  if (!permitidos.includes(limpio)) {
    throw new ErrorHttp(400, `El ${nombreCampo} tiene que ser uno de: ${permitidos.join(', ')}.`);
  }
  return limpio;
}

// El email es único en toda la tabla. Se avisa con un mensaje claro antes de que la base lo
// rechace (igual, si dos pedidos llegan juntos, el índice único responde 409 en errores.js).
async function verificarEmailLibre(email, idPropio = null) {
  const where = { email };
  if (idPropio) where.id = { [Op.ne]: idPropio };
  if (await Usuario.findOne({ where, attributes: ['id'] })) {
    throw new ErrorHttp(409, 'Ese email ya está en uso por otro usuario.');
  }
}

// GET /api/usuarios
async function listar(req, res) {
  const usuarios = await Usuario.findAll({
    attributes: { include: [[CANTIDAD_CONTENIDOS, 'cantidadContenidos']] },
    order: [['fechaRegistro', 'DESC'], ['id', 'DESC']],
  });
  res.json(usuarios.map(usuarioParaAdmin));
}

// GET /api/usuarios/:id
async function obtener(req, res) {
  res.json(usuarioParaAdmin(await buscarUsuario(req.id)));
}

// POST /api/usuarios   { nombre, email, contrasena, rol? }
// A diferencia del registro público, acá el rol SÍ se toma del cuerpo: el que lo manda es un admin.
async function crear(req, res) {
  const nombre = texto(req.body?.nombre);
  const email = texto(req.body?.email);
  const contrasena = req.body?.contrasena;
  validarNombre(nombre);
  validarEmail(email);
  validarContrasena(contrasena);
  // Si no se manda, usuario común. Si se manda algo inválido, 400 (PW1 lo cambiaba en silencio).
  const rol = req.body?.rol === undefined ? 'usuario' : leerOpcion(req.body.rol, ROLES, 'rol');

  await verificarEmailLibre(email);
  const usuario = await Usuario.create({ nombre, email, rol, contrasena: await hashear(contrasena) });
  res.status(201).json(usuarioParaAdmin(await buscarUsuario(usuario.id)));
}

// PUT /api/usuarios/:id   { nombre, email, rol, estado, contrasena? }
// La contraseña es opcional: si viene, el admin le asigna una nueva (no hay recuperación por mail).
async function actualizar(req, res) {
  const nombre = texto(req.body?.nombre);
  const email = texto(req.body?.email);
  validarNombre(nombre);
  validarEmail(email);
  const rol = leerOpcion(req.body?.rol, ROLES, 'rol');
  const estado = leerOpcion(req.body?.estado, ESTADOS, 'estado');
  const contrasena = req.body?.contrasena;
  const cambiaContrasena = contrasena !== undefined && contrasena !== '';
  if (cambiaContrasena) validarContrasena(contrasena);

  // Un admin no puede quitarse el rol ni desactivarse: como el que hace el cambio siempre es un
  // admin activo, así el sistema nunca se queda sin ninguno.
  if (req.id === req.usuario.id && (rol !== 'admin' || estado !== 'activo')) {
    throw new ErrorHttp(400, 'No podés quitarte el rol de administrador ni desactivar tu propia cuenta.');
  }

  const usuario = await buscarUsuario(req.id);
  await verificarEmailLibre(email, usuario.id);

  const cambios = { nombre, email, rol, estado };
  if (cambiaContrasena) cambios.contrasena = await hashear(contrasena);
  await usuario.update(cambios);

  // Si se lo desactiva o se lo baja a usuario, el cambio rige desde su próximo pedido: el middleware
  // de autenticación relee el usuario de la base en cada pedido, no confía en lo que dice el token.
  res.json(usuarioParaAdmin(await buscarUsuario(usuario.id)));
}

// DELETE /api/usuarios/:id
async function eliminar(req, res) {
  if (req.id === req.usuario.id) {
    throw new ErrorHttp(400, 'No podés eliminar tu propia cuenta.');
  }
  const usuario = await buscarUsuario(req.id);

  // La base borra en cascada sus contenidos, clientes, conversaciones y mensajes. Lo que la base
  // no puede borrar son los archivos subidos, que están en disco: se anotan antes y se borran
  // después, solo si el borrado en la base salió bien.
  const contenidos = await Contenido.findAll({ where: { usuarioId: usuario.id }, attributes: ['rutaArchivo'] });
  await usuario.destroy();
  for (const { rutaArchivo } of contenidos) {
    await borrarArchivo(rutaArchivo);
  }
  res.status(204).end();
}

module.exports = { buscar, listar, obtener, crear, actualizar, eliminar };
