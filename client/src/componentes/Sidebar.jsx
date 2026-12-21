// Menú lateral. Recibe por props cómo mostrarse; el resto (usuario, nombre del sitio) lo lee de Redux.
//
// Dos modos:
// - Escritorio: riel fijo a la izquierda, que se puede contraer a solo íconos (contraido/alAlternar).
// - Celular (movil): panel que entra desde la izquierda tapando la pantalla. Está oculto hasta que
//   se toca el botón ☰ de la barra superior (abierto), y se cierra con la X, tocando afuera, con
//   Escape o al elegir una opción (alCerrar).
import { flushSync } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNavegarSuave } from '../hooks/useNavegarSuave';
import { conTransicion } from '../utils/transicion';
import { cerrarSesion } from '../store/sesionSlice';
import { iniciales } from '../utils/formato';
import LogoKora from './LogoKora';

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
    { texto: 'Configuración', icono: 'bi-gear', ruta: '/configuracion' },
  ],
};
// Lo personal (datos, contraseña, tema propio) está en Mi perfil, al que se entra tocando el
// usuario al pie del menú.

export default function Sidebar({ contraido, alAlternar, movil = false, abierto = false, alCerrar }) {
  const dispatch = useDispatch();
  const navegar = useNavigate();
  const navegarSuave = useNavegarSuave();
  const { pathname } = useLocation();
  const usuario = useSelector((s) => s.sesion.usuario);
  const nombreSitio = useSelector((s) => s.sitio.configuracion?.nombreSitio) || 'Kora';

  const esAdmin = usuario?.rol === 'admin';
  // La lista se arma en cada dibujo a partir de los datos: no hace falta guardarla en un estado.
  const grupos = esAdmin ? [GRUPO_TRABAJO, GRUPO_ADMIN] : [GRUPO_TRABAJO];
  const enPerfil = pathname === '/perfil';

  // "voluntaria" evita que RutaProtegida recuerde esta página: si no, el PRÓXIMO usuario que entre
  // en esta computadora caería en la última pantalla del anterior en vez del Dashboard.
  // Con fundido: el Dashboard se desvanece sobre el login.
  function salir() {
    conTransicion(() => flushSync(() => {
      dispatch(cerrarSesion({ voluntaria: true }));
      navegar('/login', { replace: true });
    }));
  }

  // En el celular, elegir una opción también cierra el panel (si no, taparía la pantalla elegida).
  function ir(ruta) {
    navegarSuave(ruta);
    if (movil) alCerrar();
  }

  const clases = ['k-aside', contraido && 'collapsed', movil && 'movil', movil && abierto && 'abierto'].filter(Boolean).join(' ');

  return (
    // inert: cerrado en el celular, el panel queda fuera de la pantalla y además no se puede llegar a
    // sus botones con el teclado ni con un lector de pantalla.
    <aside className={clases} aria-label="Menú principal" inert={movil && !abierto}>
      {/* En escritorio el logo es también el botón para contraer o expandir el menú: al pasar el
          mouse la K se reemplaza por una flecha que indica hacia dónde se mueve. Con el menú
          abierto, además, hay una flecha al final de la fila. */}
      <div
        className={`d-flex align-items-center gap-2 pt-3 pb-3 ${contraido ? 'justify-content-center' : 'px-3'}`}
        style={{ minWidth: 0 }}
      >
        {!movil && (
          <button
            type="button"
            className="k-logo k-logo-boton"
            onClick={alAlternar}
            title={contraido ? 'Expandir menú' : 'Contraer menú'}
            aria-label={contraido ? 'Expandir menú' : 'Contraer menú'}
            aria-expanded={!contraido}
          >
            <LogoKora tamano={30} azulejo className="k-logo-letra" />
            <i className={`bi ${contraido ? 'bi-chevron-right' : 'bi-chevron-left'} k-logo-flecha`} aria-hidden="true" />
          </button>
        )}
        {!contraido && (
          <>
            {movil && <LogoKora tamano={30} azulejo className="k-logo" />}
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
        {/* El usuario es un botón: lleva a Mi perfil. */}
        <button
          type="button"
          className={`k-usuario k-usuario-boton mb-1 ${enPerfil ? 'active' : ''}`}
          onClick={() => ir('/perfil')}
          aria-current={enPerfil ? 'page' : undefined}
          aria-label={`Mi perfil: ${usuario?.nombre ?? ''}`}
          title="Mi perfil"
        >
          <div className="k-avatar" style={{ width: 22, height: 22, fontSize: 10 }}>{iniciales(usuario?.nombre)}</div>
          {!contraido && (
            <>
              <div className="d-flex flex-column flex-grow-1 text-start" style={{ minWidth: 0, lineHeight: 1.25 }}>
                <span className="text-truncate" style={{ fontSize: 13, fontWeight: 500 }}>{usuario?.nombre}</span>
                <span className="k-usuario-rol">{esAdmin ? 'Administrador' : 'Usuario'} · Mi perfil</span>
              </div>
              <i className="bi bi-chevron-right k-usuario-flecha" aria-hidden="true" />
            </>
          )}
        </button>
        <button className="k-nav-btn danger" onClick={salir} title="Cerrar sesión">
          <span className="k-nav-chip"><i className="bi bi-box-arrow-left" /></span>
          {!contraido && <span className="flex-grow-1">Cerrar sesión</span>}
        </button>
      </div>
    </aside>
  );
}
