const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

const Usuario = sequelize.define(
  'usuarios',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    nombre: { type: DataTypes.STRING(100), allowNull: false },
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: 'uq_usuarios_email',
      // Segunda barrera después de la validación del controlador: aunque alguien llame al modelo
      // desde otro lado, la base nunca recibe un email mal formado.
      validate: { isEmail: true },
    },
    // Guarda el hash de bcrypt, nunca la contraseña en texto plano.
    contrasena: { type: DataTypes.STRING(255), allowNull: false },
    rol: { type: DataTypes.ENUM('admin', 'usuario'), allowNull: false, defaultValue: 'usuario' },
    estado: { type: DataTypes.ENUM('activo', 'inactivo'), allowNull: false, defaultValue: 'activo' },
    // Si es null, el usuario ve el tema por defecto del sitio (tabla configuracion).
    temaPreferidoId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    fechaRegistro: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    ultimoAcceso: { type: DataTypes.DATE, allowNull: true },
  },
  {
    // Por defecto ninguna consulta trae el hash: así es imposible mandarlo al frontend por
    // descuido en un listado. El login lo pide explícitamente con el scope "conContrasena".
    defaultScope: { attributes: { exclude: ['contrasena'] } },
    scopes: { conContrasena: { attributes: { include: ['contrasena'] } } },
  }
);

module.exports = Usuario;
