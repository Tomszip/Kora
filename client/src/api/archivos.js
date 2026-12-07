// Archivos protegidos. La API solo entrega un archivo a su autor, a quien se lo compartieron o al
// admin, y para saber quién pide necesita el token. Un <img src="..."> o un <a href="..."> común
// NO mandan el encabezado Authorization, así que el archivo se pide con axios (que sí lo agrega
// con el interceptor) y llega como blob: los bytes crudos del archivo.
//
// En PW1 no hacía falta porque los archivos estaban en una carpeta pública de Apache... y por eso
// mismo cualquiera con la URL los podía bajar.
import { api } from './cliente';

// La API devuelve archivoUrl = "/api/contenidos/5/archivo"; axios ya tiene ".../api" como base.
function rutaRelativa(archivoUrl) {
  return archivoUrl.replace(/^\/api/, '');
}

export async function pedirArchivo(contenido, opciones = {}) {
  const { data } = await api.get(rutaRelativa(contenido.archivoUrl), { responseType: 'blob', ...opciones });
  return data;
}

// Descarga: se crea una URL local para el blob (blob:http://localhost:5173/...), se simula un clic
// en un <a download> y después se libera la URL para no dejar el archivo ocupando memoria.
export async function descargarContenido(contenido) {
  const blob = await pedirArchivo(contenido);
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${contenido.titulo}.${contenido.extension}`;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}
