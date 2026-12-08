// Cliente HTTP: una sola instancia de axios para hablar con la API. Equivale a los servicios de
// Angular de PW1 (HttpClient + getHeaders()), pero el token se agrega solo en un lugar.
import axios from 'axios';

// Vite reemplaza import.meta.env.VITE_* al compilar. Sin .env, la API se busca en la MISMA máquina
// desde la que se abrió la página, en el puerto 3000: en la PC eso es localhost, y desde un celular
// en la misma red es la IP de la PC (por ejemplo 192.168.0.19). Fijo en "localhost" no andaría en
// el celular, porque ahí "localhost" es el propio teléfono.
export const URL_API = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000/api`;

export const api = axios.create({ baseURL: URL_API });

// Se llama una vez desde main.jsx. Los interceptores son "middlewares" del lado del cliente:
// corren antes de que salga cada pedido y después de que llega cada respuesta.
// Recibe el store y la acción de cerrar sesión como parámetros (en vez de importarlos) porque el
// store importa a los slices y los slices importan este archivo: importarlos acá armaría un círculo.
export function configurarCliente(store, cerrarSesion) {
  // Antes de cada pedido: si hay sesión, se agrega "Authorization: Bearer <token>".
  api.interceptors.request.use((config) => {
    const { token } = store.getState().sesion;
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  // Después de cada respuesta: un 401 en un pedido con token quiere decir que la sesión ya no
  // sirve (venció, o el admin desactivó la cuenta). Se cierra la sesión y las rutas protegidas
  // mandan al login.
  api.interceptors.response.use(
    (respuesta) => respuesta,
    (error) => {
      const teniaToken = Boolean(error.config?.headers?.Authorization);
      if (error.response?.status === 401 && teniaToken) {
        store.dispatch(cerrarSesion());
      }
      return Promise.reject(error);
    }
  );
}

// El backend siempre responde los errores como { mensaje }. Esto lo saca de un error de axios, o
// arma uno claro si ni siquiera hubo respuesta (servidor apagado, sin red).
export function mensajeDeError(error, porDefecto = 'Ocurrió un error inesperado.') {
  if (error?.response?.data?.mensaje) return error.response.data.mensaje;
  if (error?.request && !error.response) return 'No se pudo conectar con el servidor. ¿Está levantada la API?';
  return porDefecto;
}
