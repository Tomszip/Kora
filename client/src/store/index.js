// El store de Redux: un único objeto con el estado global de la app, dividido en "slices".
// Solo va acá lo que comparten pantallas que no tienen relación entre sí (la sesión, el sitio y la
// campana). Lo que usa una sola pantalla (la lista de clientes, un formulario) queda en el
// useState de ese componente: meter todo en Redux lo complica sin ganar nada.
import { configureStore } from '@reduxjs/toolkit';
import sesion, { guardarSesion } from './sesionSlice';
import sitio from './sitioSlice';
import campana from './campanaSlice';

export const store = configureStore({
  reducer: { sesion, sitio, campana },
});

// Cada vez que cambia el estado, si cambió la sesión se guarda en localStorage. Comparar la
// referencia alcanza: con Immer, un slice que no cambió conserva el mismo objeto.
let sesionAnterior = store.getState().sesion;
store.subscribe(() => {
  const { sesion: actual } = store.getState();
  if (actual.token !== sesionAnterior.token || actual.usuario !== sesionAnterior.usuario) {
    guardarSesion(actual);
  }
  sesionAnterior = actual;
});
