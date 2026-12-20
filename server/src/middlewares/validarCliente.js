// Valida y normaliza los datos de un cliente. Es el equivalente a campos.php de PW1, pero como
// middleware: el alta y la edición lo ponen en su ruta y así aplican exactamente las mismas
// reglas. Si todo está bien, deja los datos limpios en req.datos; el controlador usa solo eso
// y nunca req.body directo, así un campo que no esperamos (por ejemplo "usuarioId") jamás llega
// a la base.
const ErrorHttp = require('../utils/ErrorHttp');
const { texto, textoOpcional, esEmail, hoyEnArgentina } = require('../utils/validacion');

const ESTADOS = ['nuevo', 'activo', 'pendiente', 'inactivo'];

// Largo máximo de cada columna en la tabla clientes.
const LARGOS = { nombre: 100, email: 150, telefono: 30, empresa: 100, ubicacion: 100 };

// DECIMAL(12,2) admite hasta 10 dígitos enteros.
const VALOR_MAXIMO = 9999999999.99;
// Un valor de negocios de $1 o $50 no describe a ningún cliente: casi siempre es un error de
// tipeo. Vacío sigue permitido ("sin valor"). El frontend usa el mismo número (FormularioCliente).
const VALOR_MINIMO = 1000;

// Acepta 125000, "125000" o "125000.50". Vacío significa "sin valor". Cualquier otra cosa es un
// error: convertirla en 0 en silencio guardaría un dato falso sin avisar.
function leerValorNegocios(valor, errores) {
  if (valor === undefined || valor === null || valor === '') return null;
  const numero = typeof valor === 'number' ? valor : Number(texto(valor));
  if ((typeof valor !== 'number' && typeof valor !== 'string') || !Number.isFinite(numero)) {
    errores.push('El valor de negocios tiene que ser un número.');
    return null;
  }
  if (numero < 0) {
    errores.push('El valor de negocios no puede ser negativo.');
    return null;
  }
  if (numero < VALOR_MINIMO) {
    errores.push(`El valor de negocios tiene que ser de al menos $${VALOR_MINIMO.toLocaleString('es-AR')}, o quedar vacío.`);
    return null;
  }
  if (numero > VALOR_MAXIMO) {
    errores.push('El valor de negocios es demasiado grande.');
    return null;
  }
  // Redondeo a centavos, que es lo que guarda la columna.
  return Math.round(numero * 100) / 100;
}

// Espera AAAA-MM-DD, el formato de <input type="date">.
function leerUltimoContacto(valor, errores) {
  const fecha = texto(valor);
  if (fecha === '') return null;

  // Que tenga la forma no alcanza: "2026-02-31" la tiene. Se arma la fecha y se comprueba que
  // al volver a texto dé lo mismo (el 31 de febrero se convertiría en 3 de marzo).
  const valida = /^\d{4}-\d{2}-\d{2}$/.test(fecha)
    && new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) === fecha;
  if (!valida) {
    errores.push('La fecha de último contacto no es válida.');
    return null;
  }
  // Comparar textos AAAA-MM-DD funciona porque el orden alfabético coincide con el cronológico.
  if (fecha > hoyEnArgentina()) {
    errores.push('La fecha de último contacto no puede ser futura.');
    return null;
  }
  return fecha;
}

function validarCliente(req, res, next) {
  const cuerpo = req.body ?? {};

  const datos = {
    nombre: texto(cuerpo.nombre),
    email: texto(cuerpo.email),
    telefono: texto(cuerpo.telefono),
    empresa: texto(cuerpo.empresa),
    ubicacion: textoOpcional(cuerpo.ubicacion),
  };

  if (!datos.nombre || !datos.email || !datos.telefono || !datos.empresa) {
    throw new ErrorHttp(400, 'Nombre, email, teléfono y empresa son obligatorios.');
  }

  const errores = [];

  for (const [campo, maximo] of Object.entries(LARGOS)) {
    if (datos[campo] && datos[campo].length > maximo) {
      errores.push(`El campo ${campo} puede tener como máximo ${maximo} caracteres.`);
    }
  }
  if (!esEmail(datos.email)) {
    errores.push('El email no es válido.');
  }

  // Estado: opcional, pero si viene tiene que ser uno de los cuatro. En PW1 un estado inválido
  // se convertía en "nuevo" sin avisar; acá se rechaza, porque es un error de quien lo mandó.
  const estado = texto(cuerpo.estado).toLowerCase();
  if (estado && !ESTADOS.includes(estado)) {
    errores.push('El estado no es válido.');
  }
  datos.estado = estado || 'nuevo';

  datos.valorNegocios = leerValorNegocios(cuerpo.valorNegocios, errores);
  datos.ultimoContacto = leerUltimoContacto(cuerpo.ultimoContacto, errores);

  if (errores.length > 0) {
    throw new ErrorHttp(400, errores.join(' '));
  }

  req.datos = datos;
  next();
}

module.exports = validarCliente;
