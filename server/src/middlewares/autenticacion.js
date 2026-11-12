// Middlewares de permisos. Un middleware es una función (req, res, next) que corre antes del
// controlador: si todo está bien llama a next() y el pedido sigue; si no, lanza un error y el
// controlador nunca se ejecuta. Así cada ruta declara qué exige, por ejemplo:
//   router.get('/usuarios', requerirAutenticacion, requerirAdmin, listarUsuarios)
const ErrorHttp = require('../utils/ErrorHttp');
const { verificarToken } = require('../utils/token');
const { Usuario } = require('../models');

async function requerirAutenticacion(req, res, next) {
  // El frontend manda el token en el encabezado "Authorization: Bearer <token>".
  const encabezado = req.get('Authorization') || '';
  const [esquema, token] = encabezado.split(' ');

  if (esquema !== 'Bearer' || !token) {
    throw new ErrorHttp(401, 'No se envió un token de autenticación.');
  }

  let payload;
  try {
    payload = verificarToken(token);
  } catch (error) {
    const mensaje = error.name === 'TokenExpiredError'
      ? 'La sesión expiró. Volvé a iniciar sesión.'
      : 'Token inválido.';
    throw new ErrorHttp(401, mensaje);
  }

  // El token prueba quién es, pero se emitió hasta un día atrás. Se busca al usuario en la base
  // en cada pedido para que un cambio hecho por el admin rija al instante: si lo borró o lo
  // desactivó, queda afuera; si le cambió el rol, vale el rol nuevo y no el que dice el token.
  const usuario = await Usuario.findByPk(payload.sub, {
    attributes: ['id', 'nombre', 'email', 'rol', 'estado', 'temaPreferidoId'],
  });

  if (!usuario) {
    throw new ErrorHttp(401, 'La cuenta ya no existe.');
  }
  if (usuario.estado !== 'activo') {
    throw new ErrorHttp(401, 'Tu cuenta está inactiva. Contactá al administrador.');
  }

  // Lo que se cuelga de req queda disponible para los middlewares y el controlador que siguen.
  req.usuario = usuario;
  next();
}

// Va siempre después de requerirAutenticacion, que es quien carga req.usuario.
function requerirAdmin(req, res, next) {
  // 403 y no 401: el usuario sí está identificado, lo que no tiene es permiso.
  if (req.usuario?.rol !== 'admin') {
    throw new ErrorHttp(403, 'No tenés permisos de administrador para esta acción.');
  }
  next();
}

module.exports = { requerirAutenticacion, requerirAdmin };
