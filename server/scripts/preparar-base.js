// Uso: npm run preparar-base
// Crea la base, las tablas y los datos mínimos. No crea el administrador: eso es tarea del
// instalador, que le pide los datos a quien instala.
const { prepararBase } = require('../src/db/preparar');
const { sequelize } = require('../src/models');

prepararBase()
  .then(() => console.log('Base lista: tablas creadas y temas cargados.'))
  .catch((error) => {
    // Si "localhost" falla por IPv6 y por IPv4, el message llega vacío: el código queda en parent.
    console.error('No se pudo preparar la base:', error.message || error.code || error.parent?.code || error.name,
      '— ¿Está encendido MySQL en el XAMPP?');
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
