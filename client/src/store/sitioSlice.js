// Datos del sitio: la configuración pública (nombre, tema por defecto, si está instalado) y el
// tema personal del usuario logueado. Con estos dos datos se decide qué tema se ve.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, mensajeDeError } from '../api/cliente';
import { cerrarSesion } from './sesionSlice';

export const cargarConfiguracion = createAsyncThunk('sitio/cargarConfiguracion', async (_, { rejectWithValue }) => {
  try {
    return (await api.get('/configuracion')).data;
  } catch (error) {
    return rejectWithValue(mensajeDeError(error));
  }
});

export const cargarMiTema = createAsyncThunk('sitio/cargarMiTema', async () => (await api.get('/temas/mio')).data);

const sitioSlice = createSlice({
  name: 'sitio',
  initialState: {
    configuracion: null, // { instalado, nombreSitio, temaActivo: { id, nombre, archivoCss } }
    estado: 'cargando', // 'cargando' | 'listo' | 'error'
    error: null,
    miTema: null, // { tema, esPersonal }
  },
  reducers: {
    // Las pantallas de Configuración usan estas acciones después de guardar, para que el cambio
    // se vea al instante sin volver a pedir nada.
    configuracionActualizada(estado, accion) {
      estado.configuracion = accion.payload;
    },
    miTemaActualizado(estado, accion) {
      estado.miTema = accion.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(cargarConfiguracion.pending, (estado) => {
        estado.estado = 'cargando';
      })
      .addCase(cargarConfiguracion.fulfilled, (estado, accion) => {
        estado.estado = 'listo';
        estado.configuracion = accion.payload;
      })
      .addCase(cargarConfiguracion.rejected, (estado, accion) => {
        estado.estado = 'error';
        estado.error = accion.payload;
      })
      .addCase(cargarMiTema.fulfilled, (estado, accion) => {
        estado.miTema = accion.payload;
      })
      // Si no se pudo saber el tema personal, se usa el del sitio (y useTemaActivo deja de esperar).
      .addCase(cargarMiTema.rejected, (estado) => {
        estado.miTema = { tema: null, esPersonal: false };
      })
      // Un slice puede escuchar acciones de otro: al cerrar sesión se olvida el tema personal y
      // vuelve a verse el del sitio.
      .addCase(cerrarSesion, (estado) => {
        estado.miTema = null;
      });
  },
});

export const { configuracionActualizada, miTemaActualizado } = sitioSlice.actions;
export default sitioSlice.reducer;
