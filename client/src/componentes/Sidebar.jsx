// Menú lateral. Recibe por props cómo mostrarse; el resto (usuario, nombre del sitio) lo lee de Redux.
//
// Dos modos:
// - Escritorio: riel fijo a la izquierda, que se puede contraer a solo íconos (contraido/alAlternar).
// - Celular (movil): panel que entra desde la izquierda tapando la pantalla. Está oculto hasta que
//   se toca el botón ☰ de la barra superior (abierto), y se cierra con la X, tocando afuera, con
//   Escape o al elegir una opción (alCerrar).
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { cerrarSesion } from '../store/sesionSlice';
import { iniciales } from '../utils/formato';

const GRUPO_TRABAJO = {
  titulo: 'Trabajo',
  items: [
    { texto: 'Dashboard', icono: 'bi-speedometer2', ruta: '/dashboard' },
    { texto: 'Conversaciones', icono: 'bi-chat-dots', ruta: '/conversaciones' },
    { texto: 'Clientes', icono: 'bi-people', ruta: '/clientes' },
    { texto: 'Mis Contenidos', icono: 'bi-folder2-open', ruta: '/contenidos' },
  ],
};
// Solo se muestra al admin. Ocultarlo es comodidad: la protección real está en el backend.
const GRUPO_ADMIN = {
  titulo: 'Administración',
  items: [
    { texto: 'Usuarios', icono: 'bi-person-gear', ruta: '/usuarios' },
    { texto: 'Categorías', icono: 'bi-tags', ruta: '/categorias' },
    { texto: 'Moderación', icono: 'bi-shield-check', ruta: '/moderacion' },
  ],
};
const GRUPO_CUENTA = {
  titulo: 'Cuenta',
  items: [{ texto: 'Configuración', icono: 'bi-gear', ruta: '/configuracion' }],
};

export default function Sidebar({ contraido, alAlternar, movil = false, abierto = false, alCerrar }) {
  const dispatch = useDispatch();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const usuario = useSelector((s) => s.sesion.usuario);
  const nombreSitio = useSelector((s) => s.sitio.configuracion?.nombreSitio) || 'Kora';

  const esAdmin = usuario?.rol === 'admin';
  // La lista se arma en cada dibujo a partir de los datos: no hace falta guardarla en un estado.
  const grupos = esAdmin ? [GRUPO_TRABAJO, GRUPO_ADMIN, GRUPO_CUENTA] : [GRUPO_TRABAJO, GRUPO_CUENTA];
  const inicialSitio = nombreSitio.charAt(0).toUpperCase();

  // "voluntaria" evita que RutaProtegida recuerde esta página: si no, el PRÓXIMO usuario que entre
  // en esta computadora caería en la última pantalla del anterior en vez del Dashboard.
  function salir() {
    dispatch(cerrarSesion({ voluntaria: true }));
    navegar('/login', { replace: true });
  }

  // En el celular, elegir una opción también cierra el panel (si no, taparía la pantalla elegida).
  function ir(ruta) {
    navegar(ruta);
    if (movil) alCerrar();
  }

  const clases = ['k-aside', contraido && 'collapsed', movil && 'movil', movil && abierto && 'abierto'].filter(Boolean).join(' ');

  return (
    // inert: cerrado en el celular, el panel queda fuera de la pantalla y además no se puede llegar a
    // sus botones con el teclado ni con un lector de pantalla.
    <aside className={clases} aria-label="Menú principal" inert={movil && !abierto}>
      {/* Con el menú abierto la flecha va al final de la fila; cerrado no hay lugar, y el logo
          mismo pasa a ser el botón para abrirlo. */}
      <div
        className={`d-flex align-items-center gap-2 pt-3 pb-3 ${contraido ? 'justify-content-center' : 'px-3'}`}
        style={{ minWidth: 0 }}
      >
        {contraido ? (
          <button className="k-logo k-logo-boton" onClick={alAlternar} title="Expandir menú" aria-label="Expandir menú">
            <span className="k-logo-letra">{inicialSitio}</span>
            <i className="bi bi-chevron-right k-logo-flecha" />
          </button>
        ) : (
          <>
            <div className="k-logo">{inicialSitio}</div>
            <span className="flex-grow-1 text-truncate" style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.01em' }}>
              {nombreSitio}
            </span>
            {movil ? (
              <button className="k-rail-toggle" onClick={alCerrar} title="Cerrar menú" aria-label="Cerrar menú">
                <i className="bi bi-x-lg" style={{ fontSize: 14 }} />
              </button>
            ) : (
              <button className="k-rail-toggle" onClick={alAlternar} title="Contraer menú" aria-label="Contraer menú">
                <i className="bi bi-chevron-left" style={{ fontSize: 13 }} />
              </button>
            )}
          </>
        )}
      </div>

      <nav className="flex-grow-1 px-2 pb-2 d-flex flex-column gap-3" style={{ overflowY: 'auto', overflowX: 'hidden' }}>
        {/* Para dibujar listas se usa map(). Cada elemento necesita una "key" única y estable: React
            la usa para saber qué fila es cuál entre un dibujo y el siguiente. */}
        {grupos.map((grupo) => (
          <div key={grupo.titulo} className="d-flex flex-column" style={{ gap: 2, minWidth: 0 }}>
            {contraido ? <div className="k-nav-rule" /> : <div className="k-nav-label">{grupo.titulo}</div>}
            {grupo.items.map((item) => {
              const activo = pathname === item.ruta;
              return (
                <button
                  key={item.ruta}
                  className={`k-nav-btn ${activo ? 'active' : ''}`}
                  aria-current={activo ? 'page' : undefined}
                  onClick={() => ir(item.ruta)}
                  title={item.texto}
                >
                  <span className="k-nav-chip"><i className={`bi ${item.icono}`} /></span>
                  {!contraido && <span className="flex-grow-1 text-truncate">{item.texto}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="k-aside-pie px-2 py-2" style={{ minWidth: 0 }}>
        <div className="k-usuario mb-1" title={`${usuario?.nombre} · ${esAdmin ? 'Administrador' : 'Usuario'}`}>
          <div className="k-avatar" style={{ width: 22, height: 22, fontSize: 10 }}>{iniciales(usuario?.nombre)}</div>
          {!contraido && (
            <div className="d-flex flex-column flex-grow-1" style={{ minWidth: 0, lineHeight: 1.25 }}>
              <span className="text-truncate" style={{ fontSize: 13, fontWeight: 500 }}>{usuario?.nombre}</span>
              <span className="k-usuario-rol">{esAdmin ? 'Administrador' : 'Usuario'}</span>
            </div>
          )}
        </div>
        <button className="k-nav-btn danger" onClick={salir} title="Cerrar sesión">
          <span className="k-nav-chip"><i className="bi bi-box-arrow-left" /></span>
          {!contraido && <span className="flex-grow-1">Cerrar sesión</span>}
        </button>
      </div>
    </aside>
  );
}
