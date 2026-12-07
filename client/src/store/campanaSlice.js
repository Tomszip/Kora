// La campana de la barra superior: cuántos contenidos compartidos sin leer tiene el usuario.
// Está en Redux porque la usan dos lugares que no tienen relación entre sí: la barra superior la
// muestra y la pantalla de contenidos la pone en cero al marcar todo como leído.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../api/cliente';
import { cerrarSesion } from './sesionSlice';

export const actualizarNoLeidos = createAsyncThunk(
  'campana/actualizar',
  async () => (await api.get('/contenidos/compartidos/no-leidos')).data.cantidad
);

const campanaSlice = createSlice({
  name: 'campana',
  initialState: { noLeidos: 0 },
  reducers: {
    noLeidosEnCero(estado) {
      estado.noLeidos = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(actualizarNoLeidos.fulfilled, (estado, accion) => {
        estado.noLeidos = accion.payload;
      })
      .addCase(cerrarSesion, (estado) => {
        estado.noLeidos = 0;
      });
  },
});

export const { noLeidosEnCero } = campanaSlice.actions;
export default campanaSlice.reducer;
