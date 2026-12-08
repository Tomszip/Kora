// Barra superior: búsqueda global, campana de compartidos sin leer y usuario.
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/cliente';
import { actualizarNoLeidos } from '../store/campanaSlice';
import { iniciales } from '../utils/formato';

// La API dice qué es cada resultado (tipo); a qué pantalla lleva y con qué ícono se muestra lo
// decide el frontend. En PW1 eso venía armado desde el PHP.
const TIPOS = {
  cliente: { etiqueta: 'Cliente', icono: 'bi-people', ruta: '/clientes' },
  contenido: { etiqueta: 'Contenido', icono: 'bi-folder2-open', ruta: '/contenidos' },
  compartido: { etiqueta: 'Compartido', icono: 'bi-inbox', ruta: '/contenidos?vista=compartidos' },
  usuario: { etiqueta: 'Usuario', icono: 'bi-person-gear', ruta: '/usuarios' },
};

export default function Navbar({ alAbrirMenu = null }) {
  const dispatch = useDispatch();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const usuario = useSelector((s) => s.sesion.usuario);
  const noLeidos = useSelector((s) => s.campana.noLeidos);

  // Estado local: solo lo usa este componente, así que no va a Redux.
  const [termino, setTermino] = useState('');
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [abierto, setAbierto] = useState(false);
  // useRef guarda una referencia a un elemento del DOM (o un valor) sin provocar un nuevo dibujo.
  const cajaRef = useRef(null);

  // La campana se actualiza al cambiar de pantalla (por ejemplo, al salir de Mis Contenidos, que
  // marca todo como leído).
  useEffect(() => {
    dispatch(actualizarNoLeidos());
  }, [pathname, dispatch]);

  // Búsqueda con "debounce": se espera a que el usuario deje de escribir 250 ms. En Angular se
  // hacía con debounceTime + switchMap de RxJS; acá, con un efecto y su función de limpieza.
  useEffect(() => {
    const limpio = termino.trim();
    if (limpio.length < 2) {
      setResultados([]);
      setBuscando(false);
      return undefined;
    }
    setBuscando(true);
    // AbortController cancela el pedido anterior si el usuario sigue escribiendo: así una respuesta
    // vieja y lenta nunca pisa a una nueva (lo que hacía switchMap).
    const controlador = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const { data } = await api.get('/busqueda', { params: { q: limpio }, signal: controlador.signal });
        setResultados(data.resultados);
        setBuscando(false);
      } catch (error) {
        if (error.name !== 'CanceledError') {
          setResultados([]);
          setBuscando(false);
        }
      }
    }, 250);

    // La función que devuelve un efecto es su "limpieza": React la corre antes de volver a
    // ejecutar el efecto (en cada tecla) y al desmontar el componente.
    return () => {
      clearTimeout(espera);
      controlador.abort();
    };
  }, [termino]);

  // Clic fuera de la caja o Escape: se cierra el desplegable.
  useEffect(() => {
    function alClic(evento) {
      if (!cajaRef.current?.contains(evento.target)) setAbierto(false);
    }
    function alTecla(evento) {
      if (evento.key === 'Escape') setAbierto(false);
    }
    document.addEventListener('click', alClic);
    document.addEventListener('keydown', alTecla);
    return () => {
      document.removeEventListener('click', alClic);
      document.removeEventListener('keydown', alTecla);
    };
  }, []);

  function limpiar() {
    setTermino('');
    setAbierto(false);
  }

  function abrirResultado(resultado) {
    limpiar();
    navegar(TIPOS[resultado.tipo].ruta);
  }

  const mostrarPanel = abierto && termino.trim().length >= 2;

  return (
    <header className="k-topbar">
      {/* Solo en el celular: abre el menú, que ahí vive escondido para dejarle el ancho al contenido. */}
      {alAbrirMenu && (
        <button type="button" className="btn btn-light px-2 flex-shrink-0" onClick={alAbrirMenu}
          title="Abrir menú" aria-label="Abrir menú">
          <i className="bi bi-list" style={{ fontSize: 20, lineHeight: 1 }} />
        </button>
      )}
      <div ref={cajaRef} className={`k-search k-search-topbar ${mostrarPanel ? 'abierto' : ''}`}>
        <i className="bi bi-search k-search-icono" />
        {/* Input "controlado": su valor sale del estado y cada tecla actualiza el estado. Es el
            equivalente al [(ngModel)] de Angular, pero escrito explícitamente. */}
        <input
          type="text"
          className="k-search-input"
          placeholder={alAbrirMenu ? 'Buscar…' : 'Buscar clientes, contenidos...'}
          aria-label="Buscar"
          value={termino}
          onChange={(e) => {
            setTermino(e.target.value);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
        />
        {termino && (
          <button className="k-search-limpiar" onClick={limpiar} title="Limpiar" aria-label="Limpiar búsqueda">
            <i className="bi bi-x-lg" />
          </button>
        )}

        {mostrarPanel && (
          <div className="k-search-panel">
            {buscando && (
              <div className="k-search-vacio">
                <span className="spinner-border spinner-border-sm me-2" />Buscando...
              </div>
            )}
            {!buscando &&
              resultados.map((r) => (
                <button key={`${r.tipo}-${r.id}`} className="k-search-item" onClick={() => abrirResultado(r)}>
                  <span className="k-tile" style={{ width: 26, height: 26 }}>
                    <i className={`bi ${TIPOS[r.tipo].icono}`} style={{ fontSize: 12 }} />
                  </span>
                  <span className="flex-grow-1 text-truncate text-start">
                    <span className="d-block text-truncate" style={{ fontSize: 13, fontWeight: 550 }}>{r.titulo}</span>
                    <span className="d-block text-truncate" style={{ fontSize: 11, color: 'var(--ink4)' }}>{r.detalle}</span>
                  </span>
                  <span className="k-tag k-tag-neutral flex-shrink-0">{TIPOS[r.tipo].etiqueta}</span>
                </button>
              ))}
            {!buscando && resultados.length === 0 && (
              <div className="k-search-vacio">No se encontró nada con ese texto.</div>
            )}
          </div>
        )}
      </div>

      <div className="flex-grow-1" />

      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        <button
          className="btn btn-light position-relative px-2"
          onClick={() => navegar('/contenidos?vista=compartidos')}
          title={noLeidos > 0 ? `${noLeidos} contenido(s) compartido(s) sin leer` : 'Sin contenidos nuevos'}
          aria-label="Contenidos compartidos sin leer"
        >
          <i className="bi bi-bell" />
          {noLeidos > 0 && <span className="k-badge-contador">{noLeidos}</span>}
        </button>
        <div className="k-avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{iniciales(usuario?.nombre)}</div>
        <span className="d-none d-md-inline text-truncate" style={{ fontSize: 13, fontWeight: 500, maxWidth: 200 }} title={usuario?.nombre}>
          {usuario?.nombre}
        </span>
      </div>
    </header>
  );
}
