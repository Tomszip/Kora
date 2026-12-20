// Dashboard: números de la cartera, actividad reciente y últimos archivos.
// Patrón de carga que se repite en todas las páginas: estado local (datos, cargando, error) +
// un useEffect que pide los datos al montar la página. Es lo que en Angular era ngOnInit + un
// servicio que devolvía un Observable.
import { useCallback, useEffect, useState } from 'react';
import EnlaceSuave from '../componentes/EnlaceSuave';
import { api, mensajeDeError } from '../api/cliente';
import {
  formatearFechaCorta, formatearNumero, formatearTamanio, inicial, tiempoRelativo,
} from '../utils/formato';

// Cómo se cuenta cada tipo de evento. La API manda { tipo, titulo, detalle } y la frase la arma
// el frontend (en PW1 el PHP mandaba la frase lista).
const EVENTOS = {
  cliente: (e) => ({ quien: e.titulo, accion: 'se sumó a tu cartera', ruta: '/clientes' }),
  conversacion: (e) => ({ quien: e.titulo, accion: 'tiene una conversación nueva', ruta: `/conversaciones?id=${e.id}` }),
  contenido: (e) => ({ quien: 'Subiste', accion: `«${e.titulo}»`, ruta: '/contenidos' }),
  compartido: (e) => ({ quien: e.detalle, accion: `te compartió «${e.titulo}»`, ruta: '/contenidos?vista=compartidos' }),
};

export default function Dashboard() {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  // useCallback guarda la misma función entre renders; así se puede usar como dependencia del
  // efecto y también desde el botón "Reintentar".
  const cargar = useCallback(async (signal) => {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.get('/dashboard', { signal });
      setDatos(data);
    } catch (err) {
      // Si el pedido se canceló porque el usuario se fue de la página, no hay nada que mostrar.
      if (err.code === 'ERR_CANCELED') return;
      setError(mensajeDeError(err, 'No se pudieron cargar los datos del panel.'));
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    // AbortController: si el componente se desmonta antes de que llegue la respuesta, la limpieza
    // cancela el pedido y no se intenta actualizar el estado de una pantalla que ya no existe.
    const control = new AbortController();
    cargar(control.signal);
    return () => control.abort();
  }, [cargar]);

  return (
    <>
      <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap mb-4">
        <div>
          <h1 className="h3 mb-1">Dashboard</h1>
          <p className="text-secondary mb-0">Tu cartera y tu actividad, de un vistazo.</p>
        </div>
        <div className="d-flex gap-2">
          <EnlaceSuave to="/contenidos" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-upload me-1" />Subir archivo
          </EnlaceSuave>
          <EnlaceSuave to="/clientes?nuevo=1" className="btn btn-dark btn-sm">
            <i className="bi bi-person-plus me-1" />Nuevo cliente
          </EnlaceSuave>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger py-2" role="alert">
          {error}
          <button type="button" className="btn btn-sm btn-outline-danger ms-2" onClick={() => cargar()}>Reintentar</button>
        </div>
      )}

      {cargando && <EsqueletoMetricas />}

      {!cargando && datos && <Contenido datos={datos} />}
    </>
  );
}

// Mientras carga se muestra la forma de lo que viene (skeleton), no un spinner.
function EsqueletoMetricas() {
  return (
    <div className="k-stats mb-4" aria-busy="true" aria-label="Cargando el panel">
      {[1, 2, 3, 4].map((i) => (
        <div className="k-stat" key={i}>
          <span className="k-skel k-skel-line corta mb-2" />
          <span className="k-skel" style={{ height: 26, width: 56, marginBottom: 8 }} />
          <span className="k-skel k-skel-line corta" />
        </div>
      ))}
    </div>
  );
}

// Componente que solo recibe props y dibuja: no pide datos ni tiene estado propio.
function Contenido({ datos }) {
  const { metricas: m, actividad, archivos } = datos;

  const principales = [
    { titulo: 'Clientes', valor: m.clientes.total, nota: `+${m.clientes.esteMes} este mes` },
    { titulo: 'Conversaciones', valor: m.conversaciones.total, nota: `${m.conversaciones.abiertas} abiertas` },
    { titulo: 'Mis contenidos', valor: m.contenidos.total, nota: `${m.contenidos.archivos} archivos · ${m.contenidos.textos} textos` },
    { titulo: 'Compartidos conmigo', valor: m.compartidosConmigo, nota: 'de otros usuarios' },
  ];

  const secundarias = [
    { titulo: 'clientes activos', valor: m.clientes.activos },
    { titulo: 'conversaciones cerradas', valor: m.conversaciones.cerradas },
    { titulo: 'mensajes registrados', valor: m.mensajes },
  ];

  return (
    <>
      <section className="k-stats mb-3" aria-label="Resumen de tu cartera">
        {/* key: React la usa para saber qué elemento de la lista es cuál entre un render y otro.
            Tiene que ser única entre hermanos y estable (en Angular era trackBy). */}
        {principales.map((p) => (
          <div className="k-stat" key={p.titulo}>
            <p className="k-stat-label">{p.titulo}</p>
            <p className="k-stat-value k-num">{formatearNumero(p.valor)}</p>
            <p className="k-stat-note">{p.nota}</p>
          </div>
        ))}
      </section>

      <p className="text-secondary mb-4" style={{ fontSize: 13 }}>
        {secundarias.map((s, i) => (
          <span key={s.titulo}>
            <span className="text-dark k-num">{formatearNumero(s.valor)}</span> {s.titulo}
            {i < secundarias.length - 1 && <span aria-hidden="true"> · </span>}
          </span>
        ))}
      </p>

      <div className="row g-3">
        <div className="col-12 col-lg-7">
          <section className="card h-100">
            <div className="card-header bg-white d-flex justify-content-between align-items-center gap-2 py-3 px-4">
              <h2 className="h6 mb-0">Actividad reciente</h2>
              <EnlaceSuave to="/conversaciones" className="small text-nowrap">Ver conversaciones</EnlaceSuave>
            </div>

            {actividad.length > 0 ? (
              <ul className="list-unstyled mb-0 px-4">
                {actividad.map((evento, i) => {
                  const { quien, accion, ruta } = EVENTOS[evento.tipo](evento);
                  return (
                    // La key combina tipo e id: un cliente 3 y un contenido 3 son eventos distintos.
                    <li key={`${evento.tipo}-${evento.id}`}
                      className={`d-flex align-items-start gap-3 py-3 ${i < actividad.length - 1 ? 'border-bottom' : ''}`}>
                      <div className="k-avatar flex-shrink-0" style={{ width: 32, height: 32, fontSize: 12 }} aria-hidden="true">
                        {inicial(evento.tipo === 'contenido' ? evento.titulo : quien)}
                      </div>
                      <div className="flex-grow-1" style={{ minWidth: 0 }}>
                        <p className="mb-0 small text-dark text-break">
                          <EnlaceSuave to={ruta} className="text-reset text-decoration-none">
                            <span className="fw-medium">{quien}</span> {accion}
                          </EnlaceSuave>
                        </p>
                        <p className="mb-0 text-secondary" style={{ fontSize: 12 }}>{tiempoRelativo(evento.fecha)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="k-empty">
                <i className="bi bi-clock-history k-empty-icon" aria-hidden="true" />
                <p className="k-empty-title">Todavía no hay actividad</p>
                <p className="k-empty-text">Acá vas a ver los clientes que cargues, las conversaciones que abras y lo que te compartan.</p>
                <EnlaceSuave to="/clientes?nuevo=1" className="btn btn-dark btn-sm">Cargar el primer cliente</EnlaceSuave>
              </div>
            )}
          </section>
        </div>

        <div className="col-12 col-lg-5">
          <section className="card h-100">
            <div className="card-header bg-white d-flex justify-content-between align-items-center gap-2 py-3 px-4">
              <h2 className="h6 mb-0">Últimos archivos subidos</h2>
              <EnlaceSuave to="/contenidos" className="small text-nowrap">Ver todos</EnlaceSuave>
            </div>

            {archivos.length > 0 ? (
              <ul className="list-unstyled mb-0 px-4">
                {archivos.map((archivo, i) => (
                  <li key={archivo.id}
                    className={`d-flex align-items-center gap-3 py-3 ${i < archivos.length - 1 ? 'border-bottom' : ''}`}>
                    <span className="k-ext">{(archivo.extension || archivo.tipo).toUpperCase()}</span>
                    <div className="flex-grow-1" style={{ minWidth: 0 }}>
                      <p className="mb-0 small fw-medium text-dark text-truncate" title={archivo.titulo}>{archivo.titulo}</p>
                      <p className="mb-0 text-secondary" style={{ fontSize: 12 }}>
                        {[formatearTamanio(archivo.tamanio), formatearFechaCorta(archivo.fechaCreacion)].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="k-empty">
                <i className="bi bi-file-earmark-arrow-up k-empty-icon" aria-hidden="true" />
                <p className="k-empty-title">Sin archivos todavía</p>
                <p className="k-empty-text">Las imágenes y documentos que subas a Mis Contenidos van a aparecer acá.</p>
                <EnlaceSuave to="/contenidos" className="btn btn-outline-secondary btn-sm">Subir un archivo</EnlaceSuave>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
