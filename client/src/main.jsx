// Punto de entrada del frontend: carga los estilos, conecta Redux y el router, y dibuja <App />
// dentro del <div id="raiz"> de index.html.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';

// Orden de los estilos: Bootstrap, sus íconos, y después los de Kora (con igual especificidad,
// gana el último). El tema elegido se agrega más tarde como <link> (ver hooks/useTemaActivo.js).
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './estilos/styles.css';
import './estilos/react.css';

import { store } from './store';
import { cerrarSesion } from './store/sesionSlice';
import { configurarCliente } from './api/cliente';
import App from './App';

// El cliente HTTP necesita el store (para leer el token y cerrar la sesión ante un 401), pero el
// store no puede importar al cliente HTTP sin armar un círculo de imports. Por eso se conectan acá.
configurarCliente(store, cerrarSesion);

createRoot(document.getElementById('raiz')).render(
  // StrictMode solo actúa en desarrollo: ejecuta dos veces los efectos para que salten a la vista
  // los que no limpian lo que dejan (intervalos, listeners, pedidos sin cancelar).
  <StrictMode>
    {/* Provider pone el store de Redux al alcance de cualquier componente (useSelector/useDispatch). */}
    <Provider store={store}>
      {/* BrowserRouter sincroniza la URL del navegador con las pantallas de React. */}
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>
);
