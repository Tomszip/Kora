const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Tabla intermedia N:M entre contenidos y los usuarios con quienes se comparten. Tiene modelo
// propio (en vez de dejar que Sequelize la genere sola) porque guarda datos extra: cuándo se
// compartió y si el destinatario ya lo vio, que es lo que alimenta la campana.
// El índice único (contenido, usuario) que impide compartir dos veces lo mismo con la misma persona
// no se declara acá: lo crea solo la asociación belongsToMany (ver models/index.js).
const ContenidoCompartido = sequelize.define('contenidos_compartidos', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  contenidoId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  usuarioId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  fechaCompartido: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  leido: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
});

module.exports = ContenidoCompartido;
