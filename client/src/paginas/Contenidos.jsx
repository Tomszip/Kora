// Mis Contenidos: subir textos, imágenes y archivos, compartirlos con otros usuarios y ver lo que
// me compartieron. Dos pestañas, y la pestaña activa vive en la URL (?vista=compartidos): así la
// campana y el dashboard pueden enlazar directo a "Compartido conmigo", y el botón Atrás funciona.
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { api, mensajeDeError } from '../api/cliente';
import { descargarContenido } from '../api/archivos';
import { noLeidosEnCero } from '../store/campanaSlice';
import FormularioContenido from '../componentes/FormularioContenido';
import PanelCompartir from '../componentes/PanelCompartir';
import ImagenProtegida from '../componentes/ImagenProtegida';
import { formatearFechaHora } from '../utils/formato';

// Ícono de Bootstrap Icons según el tipo de contenido (las imágenes muestran su miniatura).
const ICONOS = { texto: 'bi-file-text', imagen: 'bi-file-image', archivo: 'bi-file-earmark' };

export default function Contenidos() {
  const [parametros, setParametros] = useSearchParams();
  // Cualquier valor raro en la URL cae en "mios": la pestaña nunca queda en un estado inválido.
  const vista = parametros.get('vista') === 'compartidos' ? 'compartidos' : 'mios';
  // Cantidad de compartidos sin leer: la mantiene la campana en Redux y se muestra en la pestaña.
  const noLeidos = useSelector((s) => s.campana.noLeidos);

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 mb-1">Mis Contenidos</h1>
        <p className="text-secondary mb-0">Subí textos, imágenes y archivos, y compartilos con otros usuarios.</p>
      </div>

      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button type="button" className={`nav-link ${vista === 'mios' ? 'active' : ''}`}
            aria-current={vista === 'mios' ? 'page' : undefined} onClick={() => setParametros({})}>
            Mis publicaciones
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${vista === 'compartidos' ? 'active' : ''}`}
            aria-current={vista === 'compartidos' ? 'page' : undefined} onClick={() => setParametros({ vista: 'compartidos' })}>
            Compartido conmigo
            {noLeidos > 0 && <span className="k-tag k-tag-accent ms-2">{noLeidos} nuevo{noLeidos > 1 ? 's' : ''}</span>}
          </button>
        </li>
      </ul>

      {/* Cada pestaña es un componente aparte: al cambiar de pestaña se desmonta una y se monta la
          otra, y cada una pide sus datos en su propio useEffect. */}
      {vista === 'mios' ? <MisPublicaciones /> : <CompartidoConmigo />}
    </>
  );
}

// Pestaña 1: el formulario para subir y la lista de lo que publicó el usuario logueado.
// No usa useDatos porque necesita dos pedidos a la vez (contenidos y categorías).
function MisPublicaciones() {
  const [contenidos, setContenidos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [compartiendoId, setCompartiendoId] = useState(null); // contenido con el panel "Compartir" abierto

  useEffect(() => {
    // AbortController: si el usuario cambia de pestaña antes de que llegue la respuesta, la
    // limpieza cancela los pedidos y no se intenta actualizar un componente que ya no existe.
    const control = new AbortController();
    const opciones = { signal: control.signal };
    // Promise.all: los dos pedidos salen a la vez y se espera a ambos (como en el dashboard del
    // backend). Uno después del otro tardaría el doble sin ninguna necesidad.
    Promise.all([api.get('/contenidos', opciones), api.get('/categorias', opciones)])
      .then(([respContenidos, respCategorias]) => {
        setContenidos(respContenidos.data);
        setCategorias(respCategorias.data);
        setCargando(false);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return; // cancelado a propósito: no es un error
        setError(mensajeDeError(err, 'No se pudieron cargar tus contenidos.'));
        setCargando(false);
      });
    return () => control.abort();
  }, []);

  // La llama FormularioContenido con un FormData (texto + archivo). axios lo manda como
  // multipart/form-data, que es lo que espera multer en el backend. Devuelve true o false para que
  // el formulario sepa si limpiarse o conservar lo que el usuario escribió.
  async function subir(formulario) {
    setError('');
    setAviso('');
    try {
      const { data } = await api.post('/contenidos', formulario);
      // Recién creado todavía no está compartido con nadie; va primero porque es el más nuevo.
      setContenidos((lista) => [{ ...data, destinatarios: [] }, ...lista]);
      setAviso(`Se subió «${data.titulo}».`);
      return true;
    } catch (err) {
      // Si el backend lo rechaza (por ejemplo, un PDF renombrado a .jpg), llega su mensaje.
      setError(mensajeDeError(err, 'No se pudo subir el contenido.'));
      return false;
    }
  }

  // Al borrar, la cascada de la base quita también a quién se compartió, y el backend borra el
  // archivo del disco.
  async function eliminar(contenido) {
    const extra = contenido.destinatarios?.length ? ' También deja de verlo la gente con la que lo compartiste.' : '';
    if (!window.confirm(`¿Eliminar «${contenido.titulo}»?${extra} No se puede deshacer.`)) return;
    setError('');
    setAviso('');
    try {
      await api.delete(`/contenidos/${contenido.id}`);
      setContenidos((lista) => lista.filter((c) => c.id !== contenido.id));
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar el contenido.'));
    }
  }

  // La llama PanelCompartir cuando el POST de compartir salió bien (patrón "levantar el estado": el
  // hijo avisa y el padre, dueño de la lista, la actualiza).
  function compartido(contenido, usuarios) {
    // Se suman los destinatarios nuevos a ese contenido, sin volver a pedir toda la lista.
    setContenidos((lista) => lista.map((c) => (c.id === contenido.id
      ? { ...c, destinatarios: [...(c.destinatarios ?? []), ...usuarios.map(({ id, nombre }) => ({ id, nombre }))] }
      : c)));
    setCompartiendoId(null);
    setAviso(`«${contenido.titulo}» se compartió con ${usuarios.map((u) => u.nombre).join(', ')}.`);
  }

  // Se saca a esa persona de los destinatarios del contenido. El panel queda abierto, por si se
  // quiere sacar a alguien más o compartir con otro.
  function dejoDeCompartir(contenido, usuario) {
    setContenidos((lista) => lista.map((c) => (c.id === contenido.id
      ? { ...c, destinatarios: (c.destinatarios ?? []).filter((d) => d.id !== usuario.id) }
      : c)));
    setAviso(`${usuario.nombre} ya no tiene acceso a «${contenido.titulo}».`);
  }

  return (
    <>
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      {aviso && <div className="alert alert-success py-2" role="status">{aviso}</div>}

      <FormularioContenido categorias={categorias} alSubir={subir} />

      <section className="card">
        <div className="p-3 border-bottom">
          <h2 className="h6 mb-0">Mis publicaciones {!cargando && `(${contenidos.length})`}</h2>
        </div>

        {cargando && <Esqueleto />}

        {!cargando && contenidos.length === 0 && (
          <div className="k-empty">
            <i className="bi bi-folder2-open k-empty-icon" aria-hidden="true" />
            <p className="k-empty-title">Todavía no subiste nada</p>
            <p className="k-empty-text">Usá el formulario de arriba para publicar un texto, una imagen o un archivo.</p>
          </div>
        )}

        <div className="list-group list-group-flush">
          {contenidos.map((c) => (
            <div className="list-group-item p-3" key={c.id}>
              <ItemContenido contenido={c}
                detalle={c.destinatarios?.length
                  ? `Compartido con ${c.destinatarios.length} persona${c.destinatarios.length > 1 ? 's' : ''}`
                  : 'Sin compartir'}
                fecha={c.fechaCreacion}
                // Botones propios de esta pestaña; en "Compartido conmigo" no hay (no es mío).
                acciones={(
                  <>
                    <button type="button" className="btn btn-sm btn-light px-2" title="Compartir"
                      aria-label={`Compartir ${c.titulo}`} aria-expanded={compartiendoId === c.id}
                      onClick={() => setCompartiendoId(compartiendoId === c.id ? null : c.id)}>
                      <i className="bi bi-share" />
                    </button>
                    <button type="button" className="btn btn-sm btn-light px-2" title="Eliminar"
                      aria-label={`Eliminar ${c.titulo}`} onClick={() => eliminar(c)}>
                      <i className="bi bi-trash text-danger" />
                    </button>
                  </>
                )}
              />
              {compartiendoId === c.id && (
                <PanelCompartir contenido={c} alCompartir={(usuarios) => compartido(c, usuarios)}
                  alDejarDeCompartir={(usuario) => dejoDeCompartir(c, usuario)}
                  alCerrar={() => setCompartiendoId(null)} />
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

// Pestaña 2: lo que otros usuarios compartieron conmigo. Solo lectura y descarga.
function CompartidoConmigo() {
  const dispatch = useDispatch();
  const [compartidos, setCompartidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const control = new AbortController();
    api.get('/contenidos/compartidos', { signal: control.signal })
      .then(({ data }) => {
        // Se muestran con la marca "Nuevo" que traen y RECIÉN DESPUÉS se marcan como leídos. En PW1
        // el mismo GET los marcaba; ahora es un PATCH aparte, porque un GET no debe modificar datos.
        setCompartidos(data);
        setCargando(false);
        if (data.some((c) => !c.leido)) {
          api.patch('/contenidos/compartidos/leidos')
            .then(() => dispatch(noLeidosEnCero())) // apaga el número de la campana al instante
            .catch(() => {}); // si falla, la campana sigue encendida y se reintenta la próxima vez
        }
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(mensajeDeError(err, 'No se pudieron cargar los contenidos compartidos.'));
        setCargando(false);
      });
    return () => control.abort();
  }, [dispatch]);

  return (
    <section className="card">
      {error && <div className="alert alert-danger py-2 m-3" role="alert">{error}</div>}
      {cargando && <Esqueleto />}

      {!cargando && !error && compartidos.length === 0 && (
        <div className="k-empty">
          <i className="bi bi-inbox k-empty-icon" aria-hidden="true" />
          <p className="k-empty-title">Nadie te compartió nada todavía</p>
          <p className="k-empty-text">Cuando otro usuario comparta un contenido con vos, aparece acá y se enciende la campana.</p>
        </div>
      )}

      <div className="list-group list-group-flush">
        {compartidos.map((c) => (
          <div className="list-group-item p-3" key={c.id}>
            <ItemContenido contenido={c} nuevo={!c.leido}
              detalle={`Compartido por ${c.autor.nombre}`} fecha={c.fechaCompartido} />
          </div>
        ))}
      </div>
    </section>
  );
}

// Una fila de contenido. Se usa en las dos pestañas; lo que cambia (el detalle, los botones) llega
// por props. "acciones" es JSX: un componente puede recibir otros elementos como prop.
function ItemContenido({ contenido: c, detalle, fecha, nuevo, acciones }) {
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState('');

  // La descarga pasa por la API con el token (descargarContenido arma un blob y lo baja). Un enlace
  // directo a /uploads no existe: los archivos no se sirven como estáticos, por seguridad.
  async function descargar() {
    setDescargando(true);
    setError('');
    try {
      await descargarContenido(c);
    } catch {
      setError('No se pudo descargar el archivo.');
    }
    setDescargando(false);
  }

  return (
    <div className="d-flex align-items-start gap-3">
      {c.tipo === 'imagen'
        ? <ImagenProtegida contenido={c} className="rounded flex-shrink-0" style={{ width: 48, height: 48 }} />
        : (
          <div className="k-tile flex-shrink-0" style={{ width: 48, height: 48 }} aria-hidden="true">
            <i className={`bi ${ICONOS[c.tipo]} fs-5`} />
          </div>
        )}

      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <p className="fw-medium text-dark mb-0 text-truncate" title={c.titulo}>{c.titulo}</p>
          {c.extension && <span className="k-ext">{c.extension.toUpperCase()}</span>}
          {c.categoria && <span className="k-tag k-tag-neutral">{c.categoria.nombre}</span>}
          {nuevo && <span className="k-tag k-tag-accent">Nuevo</span>}
        </div>
        {/* pre-wrap respeta los saltos de línea del texto. React escapa el contenido, así que un
            <script> escrito por el usuario se ve como texto y no se ejecuta. */}
        {c.tipo === 'texto' && (
          <p className="small mb-1 text-break" style={{ whiteSpace: 'pre-wrap' }}>{c.texto}</p>
        )}
        <p className="text-secondary small mb-0">{detalle} · {formatearFechaHora(fecha)}</p>
        {error && <p className="text-danger small mb-0">{error}</p>}
      </div>

      <div className="d-flex gap-1 flex-shrink-0">
        {c.archivoUrl && (
          <button type="button" className="btn btn-sm btn-light px-2" title="Descargar"
            aria-label={`Descargar ${c.titulo}`} onClick={descargar} disabled={descargando}>
            {descargando
              ? <span className="spinner-border spinner-border-sm" aria-hidden="true" />
              : <i className="bi bi-download" />}
          </button>
        )}
        {acciones}
      </div>
    </div>
  );
}

// Filas grises animadas mientras llegan los datos: la página no "salta" cuando aparecen.
function Esqueleto() {
  return (
    <div className="k-skeleton" aria-busy="true" aria-label="Cargando">
      {[1, 2, 3].map((i) => (
        <div className="k-skel-row" key={i}>
          <span className="k-skel" style={{ width: 40, height: 40, borderRadius: 8, flex: 'none' }} />
          <span className="k-skel k-skel-line" />
        </div>
      ))}
    </div>
  );
}
