// Uso: npm run instalar   (desde la carpeta server, con MySQL encendido)
//
// Instalador de Kora: reemplaza al instalador web en PHP de PW1 (backend/instalar/index.php).
// Hace lo mismo, pero desde la consola:
//   1. pide los datos de conexión a MySQL y los prueba;
//   2. escribe server/.env (incluido un secreto JWT aleatorio);
//   3. crea la base, las tablas y los temas (src/db/preparar.js);
//   4. pide el nombre del sitio, el tema y el administrador, y los guarda (src/db/instalar.js).
//
// Si la base elegida ya tiene un sitio instalado, se niega a seguir: en PW1 lo bloqueaba la
// existencia de config.php; acá lo bloquea la marca "instalado" de la tabla configuracion.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { Writable } = require('stream');
const mysql = require('mysql2/promise');

const RUTA_ENV = path.join(__dirname, '..', '.env');

// ---------------------------------------------------------------------------------------------
// Preguntas por consola
// ---------------------------------------------------------------------------------------------

// La salida pasa por este stream para poder "silenciarla" mientras se escribe la contraseña: así
// no queda a la vista en la pantalla (ni en el historial de la consola).
const salida = new Writable({
  write(fragmento, codificacion, listo) {
    if (!salida.silenciada) process.stdout.write(fragmento);
    listo();
  },
});
const rl = readline.createInterface({ input: process.stdin, output: salida, terminal: Boolean(process.stdin.isTTY) });
// Se leen las líneas con un iterador asíncrono: guarda las que llegan antes de tiempo (por ejemplo,
// si las respuestas vienen de un archivo) en vez de perderlas.
const lineas = rl[Symbol.asyncIterator]();

async function preguntar(texto, { porDefecto = '', oculta = false } = {}) {
  const sugerencia = porDefecto !== '' && !oculta ? ` [${porDefecto}]` : '';
  process.stdout.write(`${texto}${sugerencia}: `);
  salida.silenciada = oculta;
  const { value, done } = await lineas.next();
  salida.silenciada = false;
  if (oculta) process.stdout.write('\n');
  if (done) throw new Error('Se terminó la entrada antes de completar la instalación.');
  const respuesta = value.trim();
  return respuesta === '' ? porDefecto : respuesta;
}

// Repite la pregunta hasta que la respuesta pase la validación. validar() lanza un error con un
// mensaje para el usuario (son las mismas funciones que usa la API: utils/validacion.js).
async function preguntarHastaQueSeaValida(texto, validar, opciones) {
  for (;;) {
    const respuesta = await preguntar(texto, opciones);
    try {
      validar(respuesta);
      return respuesta;
    } catch (error) {
      console.log(`  ✗ ${error.message}`);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// .env
// ---------------------------------------------------------------------------------------------

// Valores de un .env existente, para ofrecerlos como respuesta por defecto (y conservar el secreto
// JWT: si se cambiara, se cerrarían todas las sesiones abiertas).
function leerEnvExistente() {
  if (!fs.existsSync(RUTA_ENV)) return {};
  return require('dotenv').parse(fs.readFileSync(RUTA_ENV));
}

// Entre comillas simples dotenv toma el valor tal cual (un # o un espacio en la clave no lo
// rompen). Si el valor tiene comillas simples, se usan acentos graves.
function valorEnv(valor) {
  if (!valor.includes("'")) return `'${valor}'`;
  if (!valor.includes('`')) return `\`${valor}\``;
  throw new Error('La clave de MySQL no puede tener a la vez comillas simples y acentos graves.');
}

function escribirEnv(datos) {
  const contenido = [
    '# Generado por "npm run instalar". No subir a git: tiene la clave de la base y el secreto JWT.',
    `PUERTO=${datos.puerto}`,
    `ORIGEN_CLIENTE=${datos.origenCliente}`,
    '',
    `DB_HOST=${valorEnv(datos.host)}`,
    `DB_PUERTO=${datos.puertoDb}`,
    `DB_USUARIO=${valorEnv(datos.usuario)}`,
    `DB_CLAVE=${valorEnv(datos.clave)}`,
    `DB_NOMBRE=${datos.nombre}`,
    '',
    `JWT_SECRETO=${datos.secreto}`,
    `JWT_DURACION=${datos.duracion}`,
    '',
  ].join('\n');
  fs.writeFileSync(RUTA_ENV, contenido);
}

// ---------------------------------------------------------------------------------------------
// Base de datos
// ---------------------------------------------------------------------------------------------

async function pedirDatosDeConexion(previos) {
  for (;;) {
    console.log('\n1) Conexión a MySQL (Enter acepta el valor entre corchetes)');
    const host = await preguntar('   Servidor', { porDefecto: previos.DB_HOST || 'localhost' });
    const puertoDb = Number(await preguntar('   Puerto', { porDefecto: previos.DB_PUERTO || '3306' }));
    const usuario = await preguntar('   Usuario', { porDefecto: previos.DB_USUARIO || 'root' });
    const clave = await preguntar('   Clave (en XAMPP suele estar vacía)', { oculta: true });
    const nombre = await preguntarHastaQueSeaValida(
      '   Nombre de la base',
      (valor) => {
        // El nombre termina dentro de un CREATE DATABASE: solo letras, números y guion bajo.
        if (!/^[A-Za-z0-9_]{1,64}$/.test(valor)) throw new Error('Usá solo letras, números y guion bajo.');
      },
      { porDefecto: previos.DB_NOMBRE || 'kora' }
    );

    try {
      const conexion = await mysql.createConnection({ host, port: puertoDb, user: usuario, password: clave });
      const instalado = await yaEstaInstalado(conexion, nombre);
      await conexion.end();
      if (instalado) {
        console.log(`\n  ✗ La base "${nombre}" ya tiene un sitio instalado. Para reinstalar, borrala desde`);
        console.log('    phpMyAdmin (o con DROP DATABASE) y volvé a correr el instalador.');
        return null;
      }
      console.log('  ✓ Conexión correcta.');
      return { host, puertoDb, usuario, clave, nombre };
    } catch (error) {
      console.log(`  ✗ No se pudo conectar: ${describirErrorDeConexion(error)}`);
      console.log('    Probá de nuevo.');
    }
  }
}

// Traduce los errores de conexión más comunes. Ojo: cuando "localhost" falla por IPv6 (::1) y por
// IPv4 (127.0.0.1), Node junta los dos en un AggregateError cuyo message viene VACÍO; el dato útil
// está en error.code. Por eso no alcanza con mostrar error.message.
function describirErrorDeConexion(error) {
  switch (error.code) {
    case 'ECONNREFUSED':
      return 'MySQL no está escuchando en ese servidor y puerto. ¿Lo encendiste en el panel de XAMPP?';
    case 'ENOTFOUND':
      return 'no existe un servidor con ese nombre.';
    case 'ETIMEDOUT':
      return 'el servidor no respondió a tiempo.';
    case 'ER_ACCESS_DENIED_ERROR':
      return 'usuario o clave incorrectos.';
    default:
      return error.message || error.code || 'error desconocido.';
  }
}

// ¿La base existe y su configuración dice instalado = 1?
async function yaEstaInstalado(conexion, nombreBase) {
  try {
    const [filas] = await conexion.query(`SELECT instalado FROM \`${nombreBase}\`.configuracion WHERE id = 1`);
    return filas.length > 0 && Boolean(filas[0].instalado);
  } catch (error) {
    // La base o la tabla todavía no existen: no está instalado.
    if (error.code === 'ER_BAD_DB_ERROR' || error.code === 'ER_NO_SUCH_TABLE') return false;
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------
// Programa principal
// ---------------------------------------------------------------------------------------------

async function main() {
  console.log('Instalador de Kora\n==================');
  const previos = leerEnvExistente();

  const conexion = await pedirDatosDeConexion(previos);
  if (!conexion) {
    process.exitCode = 1;
    return;
  }

  escribirEnv({
    ...conexion,
    puerto: previos.PUERTO || 3000,
    origenCliente: previos.ORIGEN_CLIENTE || 'http://localhost:5173',
    // 48 bytes al azar = 96 caracteres hexadecimales. Imposible de adivinar, y distinto en cada PC.
    secreto: previos.JWT_SECRETO || crypto.randomBytes(48).toString('hex'),
    duracion: previos.JWT_DURACION || '1d',
  });
  console.log('  ✓ server/.env guardado.');

  // Recién ahora se cargan los modelos: leen el .env al importarse, y antes no existía (o tenía
  // otros datos). Por eso estos require están acá y no arriba del archivo.
  const { prepararBase } = require('../src/db/preparar');
  const { instalarSitio } = require('../src/db/instalar');
  const { sequelize, Tema, Usuario } = require('../src/models');
  const { validarNombre, validarEmail, validarContrasena } = require('../src/utils/validacion');

  try {
    await prepararBase();
    console.log('  ✓ Base, tablas y temas listos.');

    console.log('\n2) Sitio');
    const nombreSitio = await preguntarHastaQueSeaValida(
      '   Nombre del sitio',
      (valor) => {
        if (!valor || valor.length > 100) throw new Error('Tiene que tener entre 1 y 100 caracteres.');
      },
      { porDefecto: 'Kora' }
    );
    const temas = await Tema.findAll({ order: [['id', 'ASC']] });
    temas.forEach((tema, i) => console.log(`   ${i + 1}. ${tema.nombre}`));
    const opcion = await preguntarHastaQueSeaValida(
      '   Tema por defecto',
      (valor) => {
        if (!/^\d+$/.test(valor) || Number(valor) < 1 || Number(valor) > temas.length) {
          throw new Error(`Elegí un número del 1 al ${temas.length}.`);
        }
      },
      { porDefecto: '1' }
    );
    const temaId = temas[Number(opcion) - 1].id;

    console.log('\n3) Administrador');
    const nombre = await preguntarHastaQueSeaValida('   Nombre', validarNombre);
    let email;
    for (;;) {
      email = await preguntarHastaQueSeaValida('   Email', validarEmail);
      if (!(await Usuario.findOne({ where: { email } }))) break;
      console.log('  ✗ Ya hay un usuario con ese email.');
    }
    let contrasena;
    for (;;) {
      contrasena = await preguntarHastaQueSeaValida('   Contraseña (6 a 72 caracteres)', validarContrasena, { oculta: true });
      if ((await preguntar('   Repetila', { oculta: true })) === contrasena) break;
      console.log('  ✗ Las contraseñas no coinciden.');
    }

    await instalarSitio({ nombreSitio, temaId, admin: { nombre, email, contrasena } });
    console.log(`\n✓ Instalación completa. Ya podés levantar el servidor (npm run dev) y entrar con ${email}.`);
  } finally {
    await sequelize.close();
  }
}

main()
  .catch((error) => {
    console.error(`\n✗ La instalación no terminó: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
