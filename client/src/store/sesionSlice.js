// Estado de la sesión: el token JWT y los datos del usuario logueado.
//
// Un "slice" de Redux Toolkit junta en un archivo el estado inicial, los reducers (funciones que
// reciben el estado y una acción y devuelven el estado nuevo) y las acciones que se generan solas.
// Las operaciones que esperan a la API (login, registro) son "thunks" con createAsyncThunk: se
// despachan como una acción y generan tres más, pending / fulfilled / rejected, que el slice escucha.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, mensajeDeError } from '../api/cliente';

const CLAVE_STORAGE = 'kora.sesion';

// La sesión se guarda en localStorage para sobrevivir a un F5. Si lo guardado está roto, se ignora.
function sesionGuardada() {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE_STORAGE));
    if (guardada?.token && guardada?.usuario) return guardada;
  } catch {
    // JSON inválido o localStorage bloqueado: se arranca sin sesión.
  }
  return { token: null, usuario: null };
}

export function guardarSesion({ token, usuario }) {
  try {
    if (token) localStorage.setItem(CLAVE_STORAGE, JSON.stringify({ token, usuario }));
    else localStorage.removeItem(CLAVE_STORAGE);
  } catch {
    // Sin localStorage la sesión dura hasta recargar: la app igual funciona.
  }
}

// rejectWithValue hace que el error que llega al reducer sea el mensaje del backend, no un objeto
// de axios (Redux solo debe guardar datos simples, que se puedan serializar).
export const iniciarSesion = createAsyncThunk('sesion/iniciar', async (datos, { rejectWithValue }) => {
  try {
    return (await api.post('/auth/login', datos)).data;
  } catch (error) {
    return rejectWithValue(mensajeDeError(error, 'No se pudo iniciar sesión.'));
  }
});

export const registrarse = createAsyncThunk('sesion/registrarse', async (datos, { rejectWithValue }) => {
  try {
    return (await api.post('/auth/registro', datos)).data;
  } catch (error) {
    return rejectWithValue(mensajeDeError(error, 'No se pudo crear la cuenta.'));
  }
});

// Al recargar la página con una sesión guardada, se le pregunta al backend si el token sigue
// sirviendo y quién es el usuario hoy (el admin pudo haberle cambiado el rol o el nombre).
export const validarSesion = createAsyncThunk('sesion/validar', async (_, { rejectWithValue }) => {
  try {
    return (await api.get('/auth/yo')).data;
  } catch (error) {
    return rejectWithValue(mensajeDeError(error));
  }
});

const inicial = sesionGuardada();

const sesionSlice = createSlice({
  name: 'sesion',
  initialState: {
    ...inicial,
    // Con una sesión guardada, hasta confirmar con el backend no se muestra nada protegido.
    validada: !inicial.token,
    cargando: false,
    error: null,
  },
  reducers: {
    // Redux Toolkit usa Immer: se puede "modificar" el estado y por detrás arma una copia nueva.
    // Sin Immer habría que escribir return { ...estado, token: null, ... }.
    // payload opcional { voluntaria: true }: el usuario tocó "Cerrar sesión". Si no viene, la sesión
    // se cortó sola (token vencido o cuenta desactivada: el interceptor de axios recibió un 401).
    cerrarSesion(estado, accion) {
      estado.token = null;
      estado.usuario = null;
      estado.validada = true;
      estado.error = null;
      estado.salidaVoluntaria = Boolean(accion.payload?.voluntaria);
    },
    actualizarUsuario(estado, accion) {
      estado.usuario = { ...estado.usuario, ...accion.payload };
    },
    limpiarError(estado) {
      estado.error = null;
    },
  },
  extraReducers: (builder) => {
    // Login y registro responden lo mismo ({ token, usuario }), así que comparten los reducers.
    for (const thunk of [iniciarSesion, registrarse]) {
      builder
        .addCase(thunk.pending, (estado) => {
          estado.cargando = true;
          estado.error = null;
        })
        .addCase(thunk.fulfilled, (estado, accion) => {
          estado.cargando = false;
          estado.token = accion.payload.token;
          estado.usuario = accion.payload.usuario;
          estado.validada = true;
        })
        .addCase(thunk.rejected, (estado, accion) => {
          estado.cargando = false;
          estado.error = accion.payload;
        });
    }
    builder
      .addCase(validarSesion.fulfilled, (estado, accion) => {
        estado.usuario = accion.payload.usuario;
        estado.validada = true;
      })
      .addCase(validarSesion.rejected, (estado) => {
        // Si fue un 401, el interceptor ya cerró la sesión. Si el servidor no responde, se
        // mantiene la sesión guardada: no tiene sentido echar al usuario por un corte de red.
        estado.validada = true;
      });
  },
});

export const { cerrarSesion, actualizarUsuario, limpiarError } = sesionSlice.actions;
export default sesionSlice.reducer;
