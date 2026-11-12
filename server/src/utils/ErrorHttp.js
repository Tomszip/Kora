// Error con código HTTP. Los controladores y middlewares lo lanzan con "throw" y el middleware de
// errores (middlewares/errores.js) lo convierte en la respuesta. Es el equivalente a lo que en PHP
// era http_response_code + echo json_encode + exit, pero en un solo lugar.
class ErrorHttp extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

module.exports = ErrorHttp;
