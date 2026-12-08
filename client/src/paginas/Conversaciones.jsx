// Conversaciones: lista de chats (izquierda), el chat elegido (centro) y los datos del cliente
// (derecha). La página guarda la lista y cuál está elegida; los mensajes de cada chat los maneja
// PanelChat, que es el único que los usa.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, mensajeDeError } from '../api/cliente';
import { horaDeChat, horaDeMensaje, inicial } from '../utils/formato';

const ESTADOS = { nuevo: 'Nuevo', 'en-curso': 'En curso', cerrado: 'Cerrado' };
const LARGO_MAXIMO = 2000; // el mismo límite que valida el backend

// Ordena como cualquier app de mensajes: la de actividad más reciente arriba.
function ordenar(lista) {
  return [...lista].sort((a, b) => new Date(b.ultimaActividad) - new Date(a.ultimaActividad) || b.id - a.id);
}

export default function Conversaciones() {
  const [conversaciones, setConversaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [elegidaId, setElegidaId] = useState(null);
  const [mostrandoSelector, setMostrandoSelector] = useState(false);

  // ?id=5 llega desde la actividad del dashboard o desde la búsqueda global.
  const [parametros, setParametros] = useSearchParams();
  const idDeLaUrl = Number(parametros.get('id')) || null;

  useEffect(() => {
    const control = new AbortController();
    api.get('/conversaciones', { signal: control.signal })
      .then(({ data }) => {
        setConversaciones(data);
        setCargando(false);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(mensajeDeError(err, 'No se pudieron cargar las conversaciones.'));
        setCargando(false);
      });
    return () => control.abort();
  }, []);

  // Si la URL trae un id, se elige esa conversación. Depende de idDeLaUrl: si el usuario ya está
  // en esta página y busca otra conversación en la barra de arriba, también se cambia.
  useEffect(() => {
    if (idDeLaUrl) {
      setElegidaId(idDeLaUrl);
      setParametros({}, { replace: true });
    }
  }, [idDeLaUrl, setParametros]);

  // La conversación elegida se DERIVA de la lista por id, no se guarda una copia aparte. Así,
  // cuando la lista cambia (estado nuevo, último mensaje), el panel ve el dato actualizado.
  const elegida = conversaciones.find((c) => c.id === elegidaId) ?? null;

  // En celular las columnas se apilan: el chat queda debajo de la lista. Al tocar una
  // conversación, la página baja sola hasta el chat. Se marca en el clic y se hace en el efecto,
  // porque recién después de dibujar existe el chat al que hay que bajar.
  const columnaChat = useRef(null);
  const bajarAlChat = useRef(false);
  function elegir(id) {
    bajarAlChat.current = true;
    setElegidaId(id);
  }
  useEffect(() => {
    if (!bajarAlChat.current) return;
    bajarAlChat.current = false;
    if (window.matchMedia('(max-width: 991.98px)').matches) {
      columnaChat.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [elegidaId]);

  const termino = busqueda.trim().toLowerCase();
  const filtradas = termino
    ? conversaciones.filter((c) => `${c.cliente.nombre} ${c.cliente.empresa}`.toLowerCase().includes(termino))
    : conversaciones;

  // Reemplaza una conversación de la lista por su versión nueva (inmutable: lista nueva).
  function reemplazar(actualizada) {
    setConversaciones((lista) => ordenar(lista.map((c) => (c.id === actualizada.id ? actualizada : c))));
  }

  async function cambiarEstado(estado) {
    setError('');
    try {
      const { data } = await api.patch(`/conversaciones/${elegida.id}/estado`, { estado });
      reemplazar(data);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo cambiar el estado.'));
    }
  }

  // PanelChat avisa cuando se envió un mensaje, para actualizar la vista previa de la lista.
  function mensajeEnviado(mensaje) {
    reemplazar({
      ...elegida,
      ultimoMensaje: mensaje.texto,
      ultimaActividad: mensaje.fechaCreacion,
      // El backend no cambia el estado al escribir; se refleja igual que en la base.
    });
  }

  async function iniciar(clienteId) {
    setError('');
    try {
      // Devuelve 201 si la creó o 200 si ya existía una con ese cliente: en los dos casos llega
      // la conversación, así que alcanza con agregarla si no estaba y elegirla.
      const { data } = await api.post('/conversaciones', { clienteId });
      setConversaciones((lista) => (lista.some((c) => c.id === data.id) ? lista : ordenar([data, ...lista])));
      elegir(data.id);
      setMostrandoSelector(false);
      setBusqueda('');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo iniciar la conversación.'));
    }
  }

  return (
    <>
      <div className="mb-4 d-flex align-items-start justify-content-between gap-3 flex-wrap">
        <div>
          <h1 className="h3 mb-1">Conversaciones</h1>
          <p className="text-secondary mb-0">El registro de lo que hablaste con cada cliente.</p>
        </div>
        <button className="btn btn-dark btn-sm" onClick={() => setMostrandoSelector(true)}>
          <i className="bi bi-plus-lg me-1" />Nueva conversación
        </button>
      </div>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      {mostrandoSelector && (
        <SelectorCliente
          conversaciones={conversaciones}
          alElegir={iniciar}
          alCancelar={() => setMostrandoSelector(false)}
        />
      )}

      <div className="row g-3">
        {/* Columna 1: lista de chats */}
        <div className="col-12 col-lg-4 col-xl-3 d-flex flex-column conv-alto">
          <div className="card h-100 d-flex flex-column overflow-hidden">
            <div className="p-3 border-bottom">
              <div className="k-search">
                <i className="bi bi-search k-search-icono" aria-hidden="true" />
                <input type="search" className="k-search-input" placeholder="Buscar por cliente o empresa"
                  aria-label="Buscar conversaciones" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </div>
            </div>

            {cargando ? (
              <div className="k-skeleton" aria-busy="true" aria-label="Cargando conversaciones">
                {[1, 2, 3, 4].map((i) => (
                  <div className="k-skel-row" key={i}>
                    <span className="k-skel k-skel-avatar" />
                    <span className="k-skel k-skel-line" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-y-auto flex-grow-1">
                {filtradas.map((c) => (
                  <ItemConversacion key={c.id} conversacion={c} elegida={c.id === elegidaId}
                    alElegir={() => elegir(c.id)} />
                ))}
                {filtradas.length === 0 && (
                  <p className="text-secondary small text-center p-4 mb-0">
                    {conversaciones.length === 0
                      ? 'Todavía no hay conversaciones. Iniciá una con «Nueva conversación».'
                      : 'Ninguna conversación coincide con la búsqueda.'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Columna 2: el chat */}
        <div ref={columnaChat}
          className={`col-12 col-lg-8 col-xl-6 d-flex flex-column conv-alto conv-chat ${elegida ? '' : 'conv-vacia'}`}>
          <div className="card h-100 d-flex flex-column overflow-hidden">
            {elegida ? (
              // key = id: al elegir otra conversación, React descarta el panel anterior (con sus
              // mensajes y lo que estaba escrito) y monta uno nuevo. Sin la key, quedaría el
              // texto a medio escribir de un chat en el otro.
              <PanelChat key={elegida.id} conversacion={elegida}
                alCambiarEstado={cambiarEstado} alEnviar={mensajeEnviado} />
            ) : (
              <div className="flex-grow-1 d-flex align-items-center justify-content-center text-secondary flex-column gap-2 p-4">
                <i className="bi bi-chat-dots fs-1" aria-hidden="true" />
                <p className="mb-0">Elegí una conversación de la lista</p>
              </div>
            )}
          </div>
        </div>

        {/* Columna 3: datos del cliente */}
        <div className={`col-12 col-xl-3 d-flex flex-column conv-info ${elegida ? '' : 'conv-vacia'}`}>
          <div className="card h-100 overflow-y-auto">
            {elegida ? (
              <InfoCliente cliente={elegida.cliente} />
            ) : (
              <div className="p-4 text-center text-secondary">
                <i className="bi bi-person-circle fs-1 d-block mb-2" aria-hidden="true" />
                <p className="small mb-0">Elegí un chat para ver los datos del cliente</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function ItemConversacion({ conversacion: c, elegida, alElegir }) {
  return (
    <button type="button" onClick={alElegir} aria-current={elegida ? 'true' : undefined}
      className={`w-100 d-flex align-items-start gap-3 p-3 border-0 border-bottom text-start chat-item ${elegida ? 'selected' : ''}`}>
      <div className="k-avatar flex-shrink-0" style={{ width: 44, height: 44 }} aria-hidden="true">{inicial(c.cliente.nombre)}</div>
      <div className="flex-grow-1 overflow-hidden">
        <div className="d-flex justify-content-between align-items-baseline gap-2 mb-1" style={{ minWidth: 0 }}>
          <span className="fw-medium text-dark small text-truncate" title={c.cliente.nombre}>{c.cliente.nombre}</span>
          <span className="text-secondary flex-shrink-0 k-num" style={{ fontSize: 12 }}>{horaDeChat(c.ultimaActividad)}</span>
        </div>
        <p className="text-secondary text-truncate mb-1" style={{ fontSize: '0.8rem' }}>
          {c.ultimoMensaje ?? <em>Sin mensajes todavía</em>}
        </p>
        <span className={`badge-${c.estado}`}>{ESTADOS[c.estado]}</span>
      </div>
    </button>
  );
}

// El chat de una conversación. Tiene su propio estado (mensajes, texto escrito) porque nadie más
// lo necesita; lo que sí le importa al padre (cambiar el estado, que se envió algo) se lo avisa
// con las funciones que recibe por props.
function PanelChat({ conversacion, alCambiarEstado, alEnviar }) {
  const [mensajes, setMensajes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  // useRef guarda una referencia a un elemento del DOM (en Angular, @ViewChild). Cambiarlo no
  // vuelve a dibujar el componente: sirve para tocar el DOM directo, como hacer scroll.
  const contenedor = useRef(null);
  const cerrada = conversacion.estado === 'cerrado';

  useEffect(() => {
    const control = new AbortController();
    api.get(`/conversaciones/${conversacion.id}/mensajes`, { signal: control.signal })
      .then(({ data }) => {
        setMensajes(data);
        setCargando(false);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(mensajeDeError(err, 'No se pudieron cargar los mensajes.'));
        setCargando(false);
      });
    return () => control.abort();
  }, [conversacion.id]);

  // Cada vez que cambian los mensajes, se baja hasta el último (como en cualquier chat).
  useEffect(() => {
    const div = contenedor.current;
    if (div) div.scrollTop = div.scrollHeight;
  }, [mensajes]);

  async function enviar() {
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    setError('');
    try {
      const { data } = await api.post(`/conversaciones/${conversacion.id}/mensajes`, { texto: limpio });
      setMensajes((lista) => [...lista, data]);
      setTexto('');
      alEnviar(data);
    } catch (err) {
      // Por ejemplo 409 si la conversación se cerró desde otra pestaña.
      setError(mensajeDeError(err, 'No se pudo enviar el mensaje.'));
    }
    setEnviando(false);
  }

  // Enter envía; Shift+Enter hace un salto de línea (lo normal en apps de chat).
  function teclaEnTexto(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      enviar();
    }
  }

  const { cliente } = conversacion;

  return (
    <>
      <div className="p-3 border-bottom d-flex align-items-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
          <div className="k-avatar" style={{ width: 38, height: 38, fontSize: 14 }} aria-hidden="true">{inicial(cliente.nombre)}</div>
          <div style={{ minWidth: 0 }}>
            <p className="fw-semibold text-dark mb-0 small text-truncate" title={cliente.nombre}>{cliente.nombre}</p>
            <p className="text-secondary mb-0 text-truncate" style={{ fontSize: 12 }} title={cliente.empresa}>{cliente.empresa}</p>
          </div>
        </div>
        <div className="d-flex gap-2 flex-shrink-0 align-items-center">
          {/* En celular se oculta: ya se ve en la lista y le deja lugar al nombre del cliente. */}
          <span className={`badge-${conversacion.estado} d-none d-sm-inline-flex`}>{ESTADOS[conversacion.estado]}</span>
          {conversacion.estado === 'nuevo' && (
            <button className="btn btn-sm btn-outline-secondary text-nowrap" onClick={() => alCambiarEstado('en-curso')}>
              Marcar en curso
            </button>
          )}
          {cerrada ? (
            <button className="btn btn-sm btn-outline-secondary text-nowrap" onClick={() => alCambiarEstado('en-curso')}>
              Reabrir
            </button>
          ) : (
            <button className="btn btn-sm btn-outline-danger text-nowrap" onClick={() => alCambiarEstado('cerrado')}>
              Cerrar
            </button>
          )}
        </div>
      </div>

      <div ref={contenedor} className="flex-grow-1 overflow-y-auto p-3 d-flex flex-column gap-3" style={{ background: 'var(--bg)' }}>
        {cargando && (
          <div className="d-flex flex-column gap-3" aria-busy="true" aria-label="Cargando mensajes">
            <span className="k-skel align-self-end" style={{ height: 44, width: '55%', borderRadius: 12 }} />
            <span className="k-skel align-self-end" style={{ height: 44, width: '40%', borderRadius: 12 }} />
          </div>
        )}
        {!cargando && mensajes.length === 0 && (
          <p className="text-secondary small text-center my-auto">
            Todavía no hay mensajes. Anotá acá lo que hablaste con {cliente.nombre}.
          </p>
        )}
        {mensajes.map((m) => (
          <div key={m.id} className={`d-flex ${m.esPropio ? 'justify-content-end' : ''}`}>
            <div className={`px-3 py-2 rounded-3 ${m.esPropio ? 'bubble-own' : 'bubble-received'}`} style={{ maxWidth: '70%' }}>
              {/* white-space: pre-wrap respeta los saltos de línea que escribió el usuario. */}
              <p className="mb-0 small text-break" style={{ whiteSpace: 'pre-wrap' }}>{m.texto}</p>
              <p className="mb-0 text-end" style={{ fontSize: '0.7rem', opacity: 0.7 }}>{horaDeMensaje(m.fechaCreacion)}</p>
            </div>
          </div>
        ))}
      </div>

      {error && <div className="alert alert-danger py-2 m-3 mb-0" role="alert">{error}</div>}

      {cerrada ? (
        <div className="p-3 border-top text-center text-secondary small">
          Esta conversación está cerrada. Reabrila para seguir escribiendo.
        </div>
      ) : (
        <div className="p-3 border-top d-flex gap-2 align-items-end">
          <textarea className="form-control form-control-sm" rows={2} placeholder="Escribí tu mensaje… (Shift+Enter para otra línea)"
            aria-label="Mensaje" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={teclaEnTexto}
            maxLength={LARGO_MAXIMO} disabled={enviando} style={{ resize: 'none' }} />
          <button className="btn btn-dark btn-sm px-3" onClick={enviar} disabled={enviando || !texto.trim()} aria-label="Enviar mensaje">
            {enviando ? <span className="spinner-border spinner-border-sm" aria-hidden="true" /> : <i className="bi bi-send" />}
          </button>
        </div>
      )}
    </>
  );
}

function InfoCliente({ cliente }) {
  const datos = [
    { icono: 'bi-envelope', etiqueta: 'Email', valor: cliente.email },
    { icono: 'bi-telephone', etiqueta: 'Teléfono', valor: cliente.telefono },
    { icono: 'bi-building', etiqueta: 'Empresa', valor: cliente.empresa },
  ];
  return (
    <div className="p-4">
      <h2 className="h6 fw-semibold text-dark mb-3">Datos del cliente</h2>
      {datos.map((d) => (
        <div className="d-flex align-items-start gap-2 mb-3" key={d.etiqueta}>
          <i className={`bi ${d.icono} text-secondary mt-1`} aria-hidden="true" />
          <div style={{ minWidth: 0 }}>
            <p className="text-secondary mb-0" style={{ fontSize: '0.7rem' }}>{d.etiqueta}</p>
            <p className="small text-dark mb-0" style={{ overflowWrap: 'anywhere' }}>{d.valor}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// Formulario para elegir con qué cliente iniciar la conversación. Pide sus propios datos (la
// lista de clientes) porque solo los usa él.
function SelectorCliente({ conversaciones, alElegir, alCancelar }) {
  const [clientes, setClientes] = useState(null); // null = todavía cargando
  const [clienteId, setClienteId] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const control = new AbortController();
    api.get('/clientes', { signal: control.signal })
      .then(({ data }) => setClientes(data))
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(mensajeDeError(err, 'No se pudieron cargar los clientes.'));
        setClientes([]);
      });
    return () => control.abort();
  }, []);

  // Cada cliente tiene una sola conversación (índice único en la base): se avisa cuáles ya tienen.
  const conConversacion = new Set(conversaciones.map((c) => c.cliente.id));

  async function enviar(e) {
    e.preventDefault();
    if (!clienteId) return;
    setEnviando(true);
    await alElegir(Number(clienteId));
    setEnviando(false);
  }

  return (
    <section className="card p-4 mb-4" aria-labelledby="titulo-selector">
      <h2 className="h6 mb-3" id="titulo-selector">¿Con qué cliente?</h2>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {clientes === null && <p className="text-secondary small mb-0">Cargando clientes…</p>}
      {clientes?.length === 0 && !error && (
        <p className="text-secondary small mb-0">
          Todavía no tenés clientes cargados. Agregá uno desde la sección Clientes.
          <button type="button" className="btn btn-link btn-sm" onClick={alCancelar}>Cerrar</button>
        </p>
      )}
      {clientes?.length > 0 && (
        <form onSubmit={enviar}>
          <select className="form-select mb-3" value={clienteId} onChange={(e) => setClienteId(e.target.value)}
            aria-label="Cliente" autoFocus>
            <option value="" disabled>Elegí un cliente…</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre} — {c.empresa}{conConversacion.has(c.id) ? ' (ya tiene conversación)' : ''}
              </option>
            ))}
          </select>
          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-dark" disabled={!clienteId || enviando}>
              {clienteId && conConversacion.has(Number(clienteId)) ? 'Abrir' : 'Iniciar'}
            </button>
            <button type="button" className="btn btn-outline-secondary" onClick={alCancelar}>Cancelar</button>
          </div>
        </form>
      )}
    </section>
  );
}
