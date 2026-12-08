// Página de clientes: lista, filtro, alta, edición y baja. Es el componente "padre": tiene los
// datos, habla con la API y le pasa al formulario lo que necesita por props.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, mensajeDeError } from '../api/cliente';
import FormularioCliente, { ESTADOS } from '../componentes/FormularioCliente';
import { formatearFechaCorta, formatearMoneda, inicial } from '../utils/formato';

const TEXTO_ESTADO = Object.fromEntries(ESTADOS.map((e) => [e.valor, e.texto]));

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');

  // Formulario: cerrado (null), alta ('nuevo') o edición (el cliente que se edita).
  const [formulario, setFormulario] = useState(null);
  const [guardando, setGuardando] = useState(false);

  // Parámetros de la URL (?nuevo=1). El botón "Nuevo cliente" del dashboard llega con eso.
  const [parametros, setParametros] = useSearchParams();

  useEffect(() => {
    const control = new AbortController();
    api.get('/clientes', { signal: control.signal })
      .then(({ data }) => {
        setClientes(data);
        setCargando(false);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(mensajeDeError(err, 'No se pudieron cargar los clientes.'));
        setCargando(false);
      });
    return () => control.abort();
  }, []);

  useEffect(() => {
    if (parametros.get('nuevo') === '1') {
      setFormulario('nuevo');
      // Se saca el parámetro para que recargar la página no vuelva a abrir el formulario.
      setParametros({}, { replace: true });
    }
  }, [parametros, setParametros]);

  // Estado derivado: la lista filtrada NO se guarda en el estado, se calcula en cada render a
  // partir de clientes + busqueda. Guardarla aparte obligaría a mantener dos listas sincronizadas.
  // (En Angular era el getter clientesFiltrados.)
  const termino = busqueda.trim().toLowerCase();
  const filtrados = termino
    ? clientes.filter((c) => [c.nombre, c.email, c.empresa].some((v) => v.toLowerCase().includes(termino)))
    : clientes;

  async function guardar(datos) {
    setGuardando(true);
    setError('');
    try {
      if (formulario === 'nuevo') {
        const { data } = await api.post('/clientes', datos);
        // Inmutabilidad: nunca clientes.push(). Se arma un arreglo nuevo; si se modificara el
        // mismo arreglo, React no detectaría el cambio y no volvería a dibujar.
        setClientes((lista) => [data, ...lista]);
      } else {
        const { data } = await api.put(`/clientes/${formulario.id}`, datos);
        setClientes((lista) => lista.map((c) => (c.id === data.id ? data : c)));
      }
      setFormulario(null);
    } catch (err) {
      // Los errores de validación del backend (400) llegan con su mensaje: se muestran tal cual.
      setError(mensajeDeError(err, 'No se pudo guardar el cliente.'));
    }
    setGuardando(false);
  }

  async function eliminar(cliente) {
    // El mensaje nombra la consecuencia: en la base, borrar un cliente borra en cascada sus
    // conversaciones y mensajes.
    if (!window.confirm(`¿Eliminar a ${cliente.nombre}? También se borran sus conversaciones y mensajes. No se puede deshacer.`)) {
      return;
    }
    setError('');
    try {
      await api.delete(`/clientes/${cliente.id}`);
      setClientes((lista) => lista.filter((c) => c.id !== cliente.id));
      if (formulario?.id === cliente.id) setFormulario(null);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar el cliente.'));
    }
  }

  return (
    <>
      <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap mb-4">
        <div>
          <h1 className="h3 mb-1">Clientes</h1>
          <p className="text-secondary mb-0">Tu cartera de clientes y en qué estado está cada uno.</p>
        </div>
        <button className="btn btn-dark btn-sm" onClick={() => setFormulario('nuevo')}>
          <i className="bi bi-person-plus me-1" />Nuevo cliente
        </button>
      </div>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      {formulario && (
        <FormularioCliente
          // Cambiar la key fuerza a React a crear un formulario nuevo: así, pasar de editar a un
          // cliente a editar a otro arranca con los datos correctos y no con los del anterior.
          key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
          cliente={formulario === 'nuevo' ? null : formulario}
          guardando={guardando}
          alGuardar={guardar}
          alCancelar={() => setFormulario(null)}
        />
      )}

      {(clientes.length > 0 || cargando) && (
        <div className="k-toolbar">
          <div className="k-search flex-grow-1" style={{ maxWidth: 400 }}>
            <i className="bi bi-search k-search-icono" aria-hidden="true" />
            <input type="search" className="k-search-input" aria-label="Buscar clientes"
              placeholder="Buscar por nombre, email o empresa" value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)} />
          </div>
          {!cargando && <span className="text-secondary small">{filtrados.length} de {clientes.length}</span>}
        </div>
      )}

      {cargando && (
        <div className="card k-skeleton" aria-busy="true" aria-label="Cargando clientes">
          {[1, 2, 3, 4, 5].map((i) => (
            <div className="k-skel-row" key={i}>
              <span className="k-skel k-skel-avatar" />
              <span className="k-skel k-skel-line" />
              <span className="k-skel k-skel-line corta" />
            </div>
          ))}
        </div>
      )}

      {!cargando && filtrados.length > 0 && (
        <TablaClientes clientes={filtrados} alEditar={setFormulario} alEliminar={eliminar} />
      )}

      {!cargando && !error && clientes.length === 0 && (
        <div className="card k-empty">
          <i className="bi bi-people k-empty-icon" aria-hidden="true" />
          <p className="k-empty-title">Todavía no cargaste clientes</p>
          <p className="k-empty-text">Cada cliente que cargues va a poder tener conversaciones, un estado y un valor de negocios.</p>
          {!formulario && (
            <button className="btn btn-dark btn-sm" onClick={() => setFormulario('nuevo')}>Cargar el primer cliente</button>
          )}
        </div>
      )}

      {!cargando && clientes.length > 0 && filtrados.length === 0 && (
        <div className="card k-empty">
          <i className="bi bi-search k-empty-icon" aria-hidden="true" />
          {/* React escapa todo lo que se muestra con {}: si alguien busca "<script>", se ve como
              texto y no se ejecuta. Es la protección contra XSS. */}
          <p className="k-empty-title">Ningún cliente coincide con «{busqueda}»</p>
          <p className="k-empty-text">Probá con otra parte del nombre, el email o la empresa.</p>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => setBusqueda('')}>Limpiar la búsqueda</button>
        </div>
      )}
    </>
  );
}

// Tabla: se recorre de un vistazo y permite comparar clientes, cosa que una grilla de tarjetas no.
function TablaClientes({ clientes, alEditar, alEliminar }) {
  return (
    <div className="card overflow-hidden">
      <div className="table-responsive">
        <table className="table k-tabla k-tabla-fija k-tabla-movil align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th className="ps-4 py-3" scope="col">Cliente</th>
              <th className="py-3" scope="col" style={{ width: '24%' }}>Contacto</th>
              <th className="py-3" scope="col" style={{ width: 104 }}>Estado</th>
              <th className="py-3 text-end" scope="col" style={{ width: 136 }}>Valor de negocios</th>
              <th className="py-3 d-none d-xl-table-cell" scope="col" style={{ width: 136 }}>Último contacto</th>
              <th className="pe-3 py-3 text-end" scope="col" style={{ width: 96 }}><span className="visually-hidden">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {clientes.map((c) => (
              <tr key={c.id}>
                <td className="ps-4 py-3">
                  <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
                    <div className="k-avatar" style={{ width: 34, height: 34, fontSize: 13 }} aria-hidden="true">{inicial(c.nombre)}</div>
                    <div style={{ minWidth: 0 }}>
                      <p className="mb-0 fw-medium text-dark text-truncate" title={c.nombre}>{c.nombre}</p>
                      <p className="mb-0 text-secondary small text-truncate" title={c.empresa}>
                        {c.empresa}{c.ubicacion && ` · ${c.ubicacion}`}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-3 k-celda-ancha">
                  <p className="mb-0 small text-dark text-truncate" title={c.email}>{c.email}</p>
                  <p className="mb-0 small text-secondary">{c.telefono}</p>
                </td>
                <td className="py-3">
                  <span className={`badge-${c.estado}`}>{TEXTO_ESTADO[c.estado]}</span>
                </td>
                <td className="py-3 text-end k-num text-nowrap" data-label="Valor">
                  {c.valorNegocios !== null
                    ? formatearMoneda(c.valorNegocios)
                    : <span className="text-secondary" title="Sin valor cargado">—</span>}
                </td>
                <td className="py-3 small text-nowrap d-none d-xl-table-cell">
                  {c.ultimoContacto
                    ? <span className="k-num">{formatearFechaCorta(c.ultimoContacto)}</span>
                    : <span className="text-secondary" title="Sin fecha cargada">—</span>}
                </td>
                <td className="pe-3 py-3 text-end text-nowrap">
                  {/* Arrow function: hace falta pasar el cliente. Escribir onClick={alEditar(c)}
                      llamaría a la función al dibujar, no al hacer clic. */}
                  <button className="btn btn-sm btn-light px-2" onClick={() => alEditar(c)}
                    title={`Editar a ${c.nombre}`} aria-label={`Editar a ${c.nombre}`}>
                    <i className="bi bi-pencil" />
                  </button>
                  <button className="btn btn-sm btn-light px-2" onClick={() => alEliminar(c)}
                    title={`Eliminar a ${c.nombre}`} aria-label={`Eliminar a ${c.nombre}`}>
                    <i className="bi bi-trash text-danger" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
