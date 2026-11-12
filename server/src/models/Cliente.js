const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// La temática del sitio (CRM): fichas de contacto. Cada cliente pertenece al usuario que lo cargó
// y solo ese usuario lo ve.
const Cliente = sequelize.define('clientes', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  usuarioId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  nombre: { type: DataTypes.STRING(100), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, validate: { isEmail: true } },
  telefono: { type: DataTypes.STRING(30), allowNull: true },
  empresa: { type: DataTypes.STRING(100), allowNull: true },
  ubicacion: { type: DataTypes.STRING(100), allowNull: true },
  estado: {
    type: DataTypes.ENUM('nuevo', 'activo', 'pendiente', 'inactivo'),
    allowNull: false,
    defaultValue: 'nuevo',
  },
  // DATEONLY porque es un día, no un instante: evita que la zona horaria lo corra al día anterior.
  ultimoContacto: { type: DataTypes.DATEONLY, allowNull: true },
  // DECIMAL y no FLOAT: con plata no se aceptan errores de redondeo. Sequelize lo devuelve como
  // texto ("1500.00") para no perder precisión; el controlador lo convierte al responder.
  valorNegocios: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
  fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = Cliente;
