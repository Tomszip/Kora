// Controlador de autenticación: la lógica de cada ruta de /api/auth. Recibe el pedido ya filtrado
// por los middlewares, valida los datos, habla con los modelos y arma la respuesta.
const ErrorHttp = require('../utils/ErrorHttp');
const { firmarToken } = require('../utils/token');
const { hashear, coincide } = require('../utils/contrasena');
const { Usuario } = require('../models');
const { texto, validarNombre, validarEmail, validarContrasena } = require('../utils/validacion');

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
  const esCorrecta = usuario && (await coincide(contrasena, usuario.contrasena));
  if (!esCorrecta) {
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
  // Las mismas reglas que usa el ABM del admin (utils/validacion.js).
  validarNombre(nombre);
  validarEmail(email);
  validarContrasena(contrasena);

  const existente = await Usuario.findOne({ where: { email } });
  if (existente) {
    throw new ErrorHttp(409, 'Ese email ya está registrado.');
  }

  const hash = await hashear(contrasena);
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

// PUT /api/auth/perfil — cada usuario edita su propia cuenta: nombre, email y contraseña.
//   { nombre, email, contrasenaActual?, contrasenaNueva? }
// Cambiar el email (que es con lo que se entra) o la contraseña exige la contraseña actual: si
// alguien encuentra la sesión abierta en una PC ajena, no puede quedarse con la cuenta.
// El nombre se puede cambiar sin ella. Rol y estado no se tocan acá: eso es del admin.
async function actualizarPerfil(req, res) {
  const nombre = texto(req.body?.nombre);
  const email = texto(req.body?.email);
  const contrasenaActual = typeof req.body?.contrasenaActual === 'string' ? req.body.contrasenaActual : '';
  const contrasenaNueva = typeof req.body?.contrasenaNueva === 'string' ? req.body.contrasenaNueva : '';

  validarNombre(nombre);
  validarEmail(email);
  if (contrasenaNueva) validarContrasena(contrasenaNueva);

  // req.usuario viene del middleware sin el hash (defaultScope); para comparar hace falta pedirlo.
  const usuario = await Usuario.scope('conContrasena').findByPk(req.usuario.id);
  const cambiaEmail = email.toLowerCase() !== usuario.email.toLowerCase();

  if (cambiaEmail || contrasenaNueva) {
    // 400 y no 401: un 401 haría que el frontend cierre la sesión, y acá la sesión es válida; lo
    // que está mal es el dato que se escribió en el formulario.
    if (!contrasenaActual || !(await coincide(contrasenaActual, usuario.contrasena))) {
      throw new ErrorHttp(400, 'La contraseña actual no es correcta.');
    }
  }

  if (cambiaEmail) {
    const ocupado = await Usuario.findOne({ where: { email } });
    if (ocupado && ocupado.id !== usuario.id) {
      throw new ErrorHttp(409, 'Ese email ya está registrado.');
    }
  }

  const cambios = { nombre, email };
  if (contrasenaNueva) cambios.contrasena = await hashear(contrasenaNueva);
  await usuario.update(cambios);

  res.json({ usuario: usuarioPublico(usuario) });
}

module.exports = { login, registro, yo, actualizarPerfil };
