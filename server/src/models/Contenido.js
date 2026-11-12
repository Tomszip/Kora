const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Lo que suben los usuarios (texto, imagen o archivo). Núcleo de la parte 1 de la consigna; el
// admin puede ocultarlo o borrarlo (parte 2).
const Contenido = sequelize.define('contenidos', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  usuarioId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  categoriaId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  titulo: { type: DataTypes.STRING(150), allowNull: false },
  texto: { type: DataTypes.TEXT, allowNull: true },
  tipo: { type: DataTypes.ENUM('texto', 'imagen', 'archivo'), allowNull: false },
  // Ruta relativa dentro de server/uploads; null para los contenidos de solo texto.
  rutaArchivo: { type: DataTypes.STRING(255), allowNull: true },
  fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  estado: { type: DataTypes.ENUM('visible', 'oculto'), allowNull: false, defaultValue: 'visible' },
});

module.exports = Contenido;
