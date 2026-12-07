// Punto de arranque: verifica la conexión a la base y recién entonces abre el puerto. Así, si
// MySQL está apagado, se ve un mensaje claro al iniciar y no un error en el primer pedido.
const app = require('./app');
const { puerto } = require('./config/entorno');
const { sequelize } = require('./models');

async function iniciar() {
  try {
    await sequelize.authenticate();
  } catch (error) {
    console.error('No se pudo conectar a la base de datos. ¿Está encendido MySQL en el XAMPP?');
    // Si "localhost" falla por IPv6 y por IPv4, el message llega vacío: el código queda en parent.
    console.error(error.message || error.parent?.code || error.name);
    process.exit(1);
  }

  app.listen(puerto, () => {
    console.log(`API de Kora escuchando en http://localhost:${puerto}/api`);
  });
}

iniciar();
