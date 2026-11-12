// Controlador de autenticación: la lógica de cada ruta de /api/auth. Recibe el pedido ya filtrado
// por los middlewares, valida los datos, habla con los modelos y arma la respuesta.
const bcrypt = require('bcryptjs');
const ErrorHttp = require('../utils/ErrorHttp');
const { firmarToken } = require('../utils/token');
const { Usuario } = require('../models');

// Costo de bcrypt: cada +1 duplica el tiempo de calcular el hash. 10 tarda unos milisegundos en
// un login normal, pero hace carísimo probar millones de contraseñas si alguien roba la base.
const COSTO_HASH = 10;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Lo que el frontend necesita saber del usuario. Se arma a mano para no mandar nunca de más.
function usuarioPublico(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    estado: usuario.estado,
    temaPreferidoId: usuario.temaPreferidoId,
  };
}

// Los datos del cuerpo pueden venir con cualquier tipo (un número, un objeto, nada): se convierten
// a texto antes de validarlos para que .trim() o .length nunca rompan.
function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

// POST /api/auth/login
async function login(req, res) {
  const email = texto(req.body?.email);
  const contrasena = typeof req.body?.contrasena === 'string' ? req.body.contrasena : '';

  if (!email || !contrasena) {
    throw new ErrorHttp(400, 'Completá todos los campos.');
  }

  // Sequelize arma la consulta con parámetros (WHERE email = ?), nunca pegando el texto del
  // usuario en el SQL: por eso no hay inyección posible acá.
  const usuario = await Usuario.scope('conContrasena').findOne({ where: { email } });

  // Mismo mensaje si el email no existe o si la clave está mal: así no se puede averiguar qué
  // emails están registrados probando en el login.
  const coincide = usuario && (await bcrypt.compare(contrasena, usuario.contrasena));
  if (!coincide) {
    throw new ErrorHttp(401, 'Email o contraseña incorrectos.');
  }

  if (usuario.estado !== 'activo') {
    throw new ErrorHttp(403, 'Tu cuenta está inactiva. Contactá al administrador.');
  }

  await usuario.update({ ultimoAcceso: new Date() });

  res.json({ token: firmarToken(usuario), usuario: usuarioPublico(usuario) });
}

// POST /api/auth/registro
async function registro(req, res) {
  const nombre = texto(req.body?.nombre);
  const email = texto(req.body?.email);
  const contrasena = typeof req.body?.contrasena === 'string' ? req.body.contrasena : '';

  if (!nombre || !email || !contrasena) {
    throw new ErrorHttp(400, 'Completá todos los campos.');
  }
  // Los largos máximos son los de las columnas: mejor un mensaje claro que un error de la base.
  if (nombre.length > 100) {
    throw new ErrorHttp(400, 'El nombre puede tener como máximo 100 caracteres.');
  }
  if (email.length > 150 || !REGEX_EMAIL.test(email)) {
    throw new ErrorHttp(400, 'El email no es válido.');
  }
  // bcrypt solo usa los primeros 72 bytes: más largo daría una falsa sensación de seguridad.
  if (contrasena.length < 6 || contrasena.length > 72) {
    throw new ErrorHttp(400, 'La contraseña debe tener entre 6 y 72 caracteres.');
  }

  const existente = await Usuario.findOne({ where: { email } });
  if (existente) {
    throw new ErrorHttp(409, 'Ese email ya está registrado.');
  }

  const hash = await bcrypt.hash(contrasena, COSTO_HASH);
  // El rol no se toma del cuerpo del pedido: alguien podría mandar "rol": "admin". Todo registro
  // público crea un usuario común; los admins los crea otro admin o el instalador.
  const usuario = await Usuario.create({ nombre, email, contrasena: hash, ultimoAcceso: new Date() });

  res.status(201).json({ token: firmarToken(usuario), usuario: usuarioPublico(usuario) });
}

// GET /api/auth/yo — devuelve el usuario del token. El frontend lo llama al recargar la página
// para saber si la sesión guardada sigue siendo válida.
async function yo(req, res) {
  res.json({ usuario: usuarioPublico(req.usuario) });
}

module.exports = { login, registro, yo, usuarioPublico };
