// Moderación (solo admin): todas las publicaciones de todos los usuarios, incluidas las ocultas.
// El admin puede ocultarlas (dejan de verse en "Mis contenidos", en lo compartido y en la campana,
// pero no se borran), volver a mostrarlas o eliminarlas.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, mensajeDeError } from '../api/cliente';
import { descargarContenido } from '../api/archivos';
import { useDatos } from '../hooks/useDatos';
import ImagenProtegida from '../componentes/ImagenProtegida';
import { formatearFechaHora, inicial } from '../utils/formato';

// Ícono de Bootstrap Icons según el tipo de contenido (las imágenes muestran su miniatura).
const ICONOS = { texto: 'bi-file-text', imagen: 'bi-file-image', archivo: 'bi-file-earmark' };

export default function Moderacion() {
  // useSearchParams lee y escribe la parte "?usuarioId=5" de la URL. Se llega así desde Usuarios
  // ("3 · ver"); guardar el filtro en la URL permite recargar o compartir el enlace sin perderlo.
  const [parametros, setParametros] = useSearchParams();
  const usuarioId = Number(parametros.get('usuarioId')) || null;

  // La URL del pedido depende del filtro: cuando cambia, useDatos vuelve a pedir (su efecto
  // depende de [url]). El número sale de Number(), así que en la URL nunca entra texto suelto.
  const url = usuarioId ? `/contenidos/todos?usuarioId=${usuarioId}` : '/contenidos/todos';
  const { datos: contenidos, setDatos: setContenidos, cargando, error, setError } = useDatos(url, []);

  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState(''); // '' = todos · 'visible' · 'oculto'

  // Estado derivado: la lista filtrada y el contador de ocultos se calculan en cada render a partir
  // de la lista y de los filtros. No se guardan en otro useState porque podrían desincronizarse.
  const termino = busqueda.trim().toLowerCase();
  const filtrados = contenidos.filter((c) =>
    (!termino || `${c.titulo} ${c.autor.nombre} ${c.autor.email}`.toLowerCase().includes(termino))
    && (!estado || c.estado === estado));
  const ocultos = contenidos.filter((c) => c.estado === 'oculto').length;
  const autorFiltrado = usuarioId ? contenidos[0]?.autor : null;

  // Ocultar / volver a mostrar. Es un PATCH porque cambia un solo campo. La API devuelve el
  // contenido actualizado y se reemplaza en la lista, sin volver a pedirla.
  async function alternarEstado(contenido) {
    const nuevo = contenido.estado === 'visible' ? 'oculto' : 'visible';
    setError('');
    try {
      const { data } = await api.patch(`/contenidos/${contenido.id}/estado`, { estado: nuevo });
      setContenidos((lista) => lista.map((c) => (c.id === data.id ? data : c)));
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo cambiar el estado.'));
    }
  }

  // Borrar sí es definitivo: el backend borra la fila (y en cascada a quién se compartió) y
  // también el archivo del disco. Por eso se pide confirmación antes.
  async function eliminar(contenido) {
    if (!window.confirm(`¿Eliminar «${contenido.titulo}» de ${contenido.autor.nombre}? También se borra su archivo. No se puede deshacer.`)) return;
    setError('');
    try {
      await api.delete(`/contenidos/${contenido.id}`);
      setContenidos((lista) => lista.filter((c) => c.id !== contenido.id));
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar el contenido.'));
    }
  }

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 mb-1">Moderación</h1>
        <p className="text-secondary mb-0">Todas las publicaciones del sitio. Ocultar no borra: el autor deja de verla y nadie la recibe.</p>
      </div>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      {/* Aviso del filtro por autor. "Ver todas" vacía los parámetros de la URL, lo que cambia
          la url del pedido y useDatos vuelve a traer todo. */}
      {usuarioId && (
        <div className="alert alert-secondary py-2 d-flex align-items-center justify-content-between gap-2">
          <span>Mostrando solo las publicaciones de <b>{autorFiltrado?.nombre ?? `el usuario ${usuarioId}`}</b>.</span>
          <button className="btn btn-sm btn-outline-secondary" onClick={() => setParametros({})}>Ver todas</button>
        </div>
      )}

      <div className="k-toolbar flex-wrap">
        <div className="k-search flex-grow-1" style={{ minWidth: 200, maxWidth: 400 }}>
          <i className="bi bi-search k-search-icono" aria-hidden="true" />
          <input type="search" className="k-search-input" placeholder="Buscar por título o autor" aria-label="Buscar contenidos"
            value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <select className="form-select form-select-sm" style={{ maxWidth: 170 }} value={estado}
          onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          <option value="visible">Visibles</option>
          <option value="oculto">Ocultos</option>
        </select>
        {!cargando && <span className="text-secondary small">{filtrados.length} de {contenidos.length} · {ocultos} oculto{ocultos === 1 ? '' : 's'}</span>}
      </div>

      {cargando ? (
        <div className="card k-skeleton" aria-busy="true" aria-label="Cargando publicaciones">
          {[1, 2, 3, 4].map((i) => (
            <div className="k-skel-row" key={i}><span className="k-skel k-skel-avatar" /><span className="k-skel k-skel-line" /></div>
          ))}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-responsive">
            <table className="table k-tabla k-tabla-fija k-tabla-movil align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4 py-3" scope="col">Publicación</th>
                  <th className="py-3" scope="col" style={{ width: '26%' }}>Autor</th>
                  <th className="py-3 d-none d-xl-table-cell" scope="col" style={{ width: 130 }}>Categoría</th>
                  <th className="py-3" scope="col" style={{ width: 104 }}>Estado</th>
                  <th className="py-3 d-none d-lg-table-cell" scope="col" style={{ width: 170 }}>Fecha</th>
                  <th className="pe-3 py-3 text-end" scope="col" style={{ width: 132 }}><span className="visually-hidden">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((c) => (
                  <tr key={c.id} className={c.estado === 'oculto' ? 'opacity-75' : ''}>
                    <td className="ps-4 py-3">
                      <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                        {/* ImagenProtegida pide la imagen con el token (un <img src> no lo manda). */}
                        {c.tipo === 'imagen'
                          ? <ImagenProtegida contenido={c} className="rounded flex-shrink-0" style={{ width: 36, height: 36 }} />
                          : <div className="k-tile flex-shrink-0" style={{ width: 36, height: 36 }} aria-hidden="true"><i className={`bi ${ICONOS[c.tipo]}`} /></div>}
                        <div style={{ minWidth: 0 }}>
                          <p className="mb-0 fw-medium text-dark small text-truncate" title={c.titulo}>{c.titulo}</p>
                          {c.tipo === 'texto' && <p className="mb-0 text-secondary text-truncate" style={{ fontSize: 12 }} title={c.texto}>{c.texto}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 k-celda-ancha">
                      <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                        <div className="k-avatar flex-shrink-0" style={{ width: 28, height: 28, fontSize: 11 }} aria-hidden="true">{inicial(c.autor.nombre)}</div>
                        <div style={{ minWidth: 0 }}>
                          <p className="mb-0 small text-dark text-truncate" title={c.autor.nombre}>{c.autor.nombre}</p>
                          <p className="mb-0 text-secondary text-truncate" style={{ fontSize: 12 }} title={c.autor.email}>{c.autor.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-secondary small text-truncate d-none d-xl-table-cell">{c.categoria?.nombre ?? '—'}</td>
                    <td className="py-3">
                      <span className={`k-tag ${c.estado === 'visible' ? 'k-tag-ok' : 'k-tag-muted'}`}>
                        {c.estado === 'visible' ? 'Visible' : 'Oculto'}
                      </span>
                    </td>
                    <td className="py-3 text-secondary small text-nowrap d-none d-lg-table-cell">{formatearFechaHora(c.fechaCreacion)}</td>
                    <td className="pe-3 py-3 text-end text-nowrap">
                      {/* Solo los contenidos con archivo tienen descarga; los de texto no. */}
                      {c.archivoUrl && (
                        <button className="btn btn-sm btn-light px-2" onClick={() => descargarContenido(c).catch(() => setError('No se pudo descargar el archivo.'))}
                          title="Descargar" aria-label={`Descargar ${c.titulo}`}>
                          <i className="bi bi-download" />
                        </button>
                      )}
                      <button className="btn btn-sm btn-light px-2" onClick={() => alternarEstado(c)}
                        title={c.estado === 'visible' ? 'Ocultar' : 'Volver a mostrar'}
                        aria-label={`${c.estado === 'visible' ? 'Ocultar' : 'Mostrar'} ${c.titulo}`}>
                        <i className={`bi ${c.estado === 'visible' ? 'bi-eye-slash' : 'bi-eye'}`} />
                      </button>
                      <button className="btn btn-sm btn-light px-2" onClick={() => eliminar(c)}
                        title="Eliminar" aria-label={`Eliminar ${c.titulo}`}>
                        <i className="bi bi-trash text-danger" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtrados.length === 0 && (
                  <tr><td colSpan={6} className="text-center text-secondary py-5">
                    {contenidos.length === 0 ? 'Todavía no hay publicaciones.' : 'Ninguna publicación coincide con los filtros.'}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
