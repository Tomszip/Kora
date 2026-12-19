// Configuración: cada usuario edita SU cuenta (nombre, email y contraseña) y elige SU tema (solo
// cambia lo que ve él). El admin, además, el nombre del sitio y el tema por defecto (lo que ven
// todos los que no eligieron uno propio).
//
// No hace falta recargar nada después de guardar: se actualiza el store de Redux (sitioSlice) y el
// hook useTemaActivo, que está escuchando ese dato, cambia la hoja de estilos y el título solo.
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api, mensajeDeError } from '../api/cliente';
import { configuracionActualizada, miTemaActualizado } from '../store/sitioSlice';
import { actualizarUsuario } from '../store/sesionSlice';

// Los colores de muestra van a mano a propósito: enseñan cómo se ve OTRO tema, así que no pueden
// salir de las variables CSS del tema activo. Mitad fondo, mitad acento.
const MUESTRAS = {
  Claro: ['#F3F8F8', '#006A75'],
  Oscuro: ['#0D1416', '#56C4CA'],
  'Alto contraste': ['#FFFFFF', '#020B10'],
};

function fondoDeMuestra(nombre) {
  const [fondo, acento] = MUESTRAS[nombre] || MUESTRAS.Claro;
  return `linear-gradient(135deg, ${fondo} 50%, ${acento} 50%)`;
}

export default function Configuracion() {
  const dispatch = useDispatch();
  const esAdmin = useSelector((s) => s.sesion.usuario?.rol === 'admin');
  const configuracion = useSelector((s) => s.sitio.configuracion);

  const [temas, setTemas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  // Mi tema: null significa "usar el del sitio".
  const [miTemaId, setMiTemaId] = useState(null);
  const [guardandoMio, setGuardandoMio] = useState(false);

  // Sitio (solo admin). Arrancan con lo que ya está en el store.
  const [nombreSitio, setNombreSitio] = useState(configuracion?.nombreSitio ?? '');
  const [temaSitioId, setTemaSitioId] = useState(configuracion?.temaActivo?.id ?? null);
  const [guardandoSitio, setGuardandoSitio] = useState(false);

  // Dos pedidos independientes que la pantalla necesita juntos: Promise.all los lanza en paralelo
  // y espera a ambos (es el forkJoin de RxJS que usábamos en Angular).
  useEffect(() => {
    const control = new AbortController();
    Promise.all([
      api.get('/temas', { signal: control.signal }),
      api.get('/temas/mio', { signal: control.signal }),
    ])
      .then(([{ data: lista }, { data: mio }]) => {
        setTemas(lista);
        setMiTemaId(mio.esPersonal ? mio.tema.id : null);
        dispatch(miTemaActualizado(mio));
        setCargando(false);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(mensajeDeError(err, 'No se pudieron cargar los temas.'));
        setCargando(false);
      });
    return () => control.abort();
  }, [dispatch]);

  // Dato derivado: no se guarda en el estado, se calcula al dibujar.
  const nombreTemaSitio = configuracion?.temaActivo?.nombre || 'el del sitio';

  async function guardarMiTema() {
    setError('');
    setExito('');
    setGuardandoMio(true);
    try {
      const { data } = await api.put('/temas/mio', { temaId: miTemaId });
      dispatch(miTemaActualizado(data)); // useTemaActivo cambia la hoja de estilos al instante
      setExito(miTemaId === null ? 'Listo, volvés a usar el tema del sitio.' : 'Tu tema quedó guardado.');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar tu tema.'));
    }
    setGuardandoMio(false);
  }

  async function guardarSitio(e) {
    e.preventDefault();
    setError('');
    setExito('');
    if (!nombreSitio.trim()) return setError('El nombre del sitio es obligatorio.');
    if (!temaSitioId) return setError('Elegí un tema por defecto.');

    setGuardandoSitio(true);
    try {
      const { data } = await api.put('/configuracion', { nombreSitio: nombreSitio.trim(), temaActivoId: temaSitioId });
      // Al actualizar el store cambian solos el título de la pestaña, el nombre en el menú y, si
      // el admin no tiene tema propio, los colores.
      dispatch(configuracionActualizada(data));
      setTemas((lista) => lista.map((t) => ({ ...t, activo: t.id === data.temaActivo.id })));
      setNombreSitio(data.nombreSitio);
      setExito('Configuración del sitio guardada.');
    } catch (err) {
      setError(mensajeDeError(err, 'Error al guardar la configuración.'));
    }
    setGuardandoSitio(false);
  }

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 mb-1">Configuración</h1>
        <p className="text-secondary mb-0">
          {esAdmin ? 'Tu cuenta, tu tema personal y la configuración general del sitio' : 'Tu cuenta y cómo querés ver el sitio'}
        </p>
      </div>

      <MiCuenta />

      {error && <div className="alert alert-danger py-2 small" role="alert">{error}</div>}
      {exito && <div className="alert alert-success py-2 small" role="status">{exito}</div>}

      {cargando ? (
        <div className="card k-skeleton mb-4" aria-busy="true" aria-label="Cargando temas">
          {[1, 2, 3].map((i) => (
            <div className="k-skel-row" key={i}>
              <span className="k-skel k-skel-avatar" /><span className="k-skel k-skel-line" /><span className="k-skel k-skel-line corta" />
            </div>
          ))}
        </div>
      ) : (
        <div className="row g-4">
          <div className={esAdmin ? 'col-12 col-lg-6' : 'col-12'}>
            <section className="card p-4 h-100" aria-labelledby="titulo-mi-tema">
              <h2 className="h6 mb-1" id="titulo-mi-tema">Mi tema</h2>
              <p className="text-secondary small mb-3">Solo cambia cómo ves el sitio vos. No afecta a los demás usuarios.</p>

              <div className="d-flex flex-column gap-2 mb-4" role="radiogroup" aria-label="Mi tema">
                <OpcionTema nombreGrupo="mi-tema" elegida={miTemaId === null} alElegir={() => setMiTemaId(null)}
                  titulo="Usar el tema del sitio" detalle={`Ahora mismo: ${nombreTemaSitio}`}
                  icono={<div className="k-tile tema-swatch"><i className="bi bi-building" /></div>} />
                {temas.map((t) => (
                  <OpcionTema key={t.id} nombreGrupo="mi-tema" elegida={miTemaId === t.id}
                    alElegir={() => setMiTemaId(t.id)} titulo={t.nombre} />
                ))}
              </div>

              <button className="btn btn-dark align-self-start mt-auto" onClick={guardarMiTema} disabled={guardandoMio}>
                {guardandoMio && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                Guardar mi tema
              </button>
            </section>
          </div>

          {esAdmin && (
            <div className="col-12 col-lg-6">
              <section className="card p-4 h-100" aria-labelledby="titulo-sitio">
                <h2 className="h6 mb-1" id="titulo-sitio">Configuración del sitio</h2>
                <p className="text-secondary small mb-3">Afecta a todos los usuarios que no hayan elegido un tema propio.</p>

                <form onSubmit={guardarSitio} noValidate className="d-flex flex-column h-100">
                  <div className="mb-4">
                    <label className="form-label" htmlFor="conf-nombre">Nombre del sitio</label>
                    <input id="conf-nombre" className="form-control" value={nombreSitio} maxLength={100}
                      onChange={(e) => setNombreSitio(e.target.value)} placeholder="Nombre que se muestra como título" />
                    <small className="text-secondary">Aparece en la pestaña del navegador, en el menú y en las pantallas de acceso.</small>
                  </div>

                  <div className="mb-4" role="radiogroup" aria-label="Tema por defecto">
                    <p className="form-label mb-2">Tema por defecto</p>
                    <div className="d-flex flex-column gap-2">
                      {temas.map((t) => (
                        <OpcionTema key={t.id} nombreGrupo="tema-sitio" elegida={temaSitioId === t.id}
                          alElegir={() => setTemaSitioId(t.id)} titulo={t.nombre} />
                      ))}
                    </div>
                  </div>

                  <button type="submit" className="btn btn-dark align-self-start mt-auto" disabled={guardandoSitio}>
                    {guardandoSitio && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                    Guardar configuración del sitio
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      )}
    </>
  );
}

// Mi cuenta: nombre, email y contraseña del usuario logueado (PUT /auth/perfil). Tiene sus propios
// mensajes de error y éxito para que no se mezclen con los de los temas.
// Cambiar el email o la contraseña pide la contraseña actual; el backend lo vuelve a exigir.
function MiCuenta() {
  const dispatch = useDispatch();
  const usuario = useSelector((s) => s.sesion.usuario);
  const [datos, setDatos] = useState({
    nombre: usuario?.nombre ?? '',
    email: usuario?.email ?? '',
    contrasenaNueva: '',
    confirmar: '',
    contrasenaActual: '',
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  // Derivado: la contraseña actual solo se pide cuando hace falta.
  const cambiaEmail = datos.email.trim().toLowerCase() !== (usuario?.email ?? '').toLowerCase();
  const pideActual = cambiaEmail || datos.contrasenaNueva !== '';

  function cambiar(e) {
    setDatos((anterior) => ({ ...anterior, [e.target.name]: e.target.value }));
  }

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setExito('');
    if (!datos.nombre.trim() || !datos.email.trim()) return setError('El nombre y el email son obligatorios.');
    if (datos.contrasenaNueva) {
      if (datos.contrasenaNueva.length < 6 || datos.contrasenaNueva.length > 72) {
        return setError('La contraseña nueva debe tener entre 6 y 72 caracteres.');
      }
      if (datos.contrasenaNueva !== datos.confirmar) return setError('Las contraseñas nuevas no coinciden.');
    }
    if (pideActual && !datos.contrasenaActual) {
      return setError('Para cambiar el email o la contraseña, escribí tu contraseña actual.');
    }

    setGuardando(true);
    try {
      const cuerpo = { nombre: datos.nombre.trim(), email: datos.email.trim() };
      if (pideActual) cuerpo.contrasenaActual = datos.contrasenaActual;
      if (datos.contrasenaNueva) cuerpo.contrasenaNueva = datos.contrasenaNueva;
      const { data } = await api.put('/auth/perfil', cuerpo);
      // Se actualiza la sesión en Redux: el nombre del menú y de la barra cambian al instante, y el
      // store lo guarda en localStorage. Las contraseñas se borran del formulario.
      dispatch(actualizarUsuario({ nombre: data.usuario.nombre, email: data.usuario.email }));
      setDatos({ nombre: data.usuario.nombre, email: data.usuario.email, contrasenaNueva: '', confirmar: '', contrasenaActual: '' });
      setExito(datos.contrasenaNueva ? 'Tus datos y tu contraseña nueva quedaron guardados.' : 'Tus datos quedaron guardados.');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron guardar tus datos.'));
    }
    setGuardando(false);
  }

  return (
    <section className="card p-4 mb-4" aria-labelledby="titulo-mi-cuenta">
      <h2 className="h6 mb-1" id="titulo-mi-cuenta">Mi cuenta</h2>
      <p className="text-secondary small mb-3">Tus datos para entrar al sitio. La contraseña nueva es opcional.</p>

      {error && <div className="alert alert-danger py-2 small" role="alert">{error}</div>}
      {exito && <div className="alert alert-success py-2 small" role="status">{exito}</div>}

      <form onSubmit={guardar} noValidate>
        <div className="row g-3 mb-3">
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="cuenta-nombre">Nombre</label>
            <input id="cuenta-nombre" name="nombre" className="form-control" value={datos.nombre}
              onChange={cambiar} maxLength={100} autoComplete="name" />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="cuenta-email">Email</label>
            <input id="cuenta-email" name="email" type="email" className="form-control" value={datos.email}
              onChange={cambiar} maxLength={150} autoComplete="email" autoCapitalize="none" />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="cuenta-nueva">
              Contraseña nueva <span className="text-secondary fw-normal">(vacía = no cambiarla)</span>
            </label>
            <input id="cuenta-nueva" name="contrasenaNueva" type="password" className="form-control"
              value={datos.contrasenaNueva} onChange={cambiar} placeholder="Mínimo 6 caracteres" autoComplete="new-password" />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="cuenta-confirmar">Repetir contraseña nueva</label>
            <input id="cuenta-confirmar" name="confirmar" type="password" className="form-control"
              value={datos.confirmar} onChange={cambiar} disabled={!datos.contrasenaNueva} autoComplete="new-password" />
          </div>
          {/* Solo aparece si cambia el email o la contraseña: para cambiar el nombre no hace falta. */}
          {pideActual && (
            <div className="col-12 col-md-6">
              <label className="form-label" htmlFor="cuenta-actual">Contraseña actual</label>
              <input id="cuenta-actual" name="contrasenaActual" type="password" className="form-control"
                value={datos.contrasenaActual} onChange={cambiar} autoComplete="current-password"
                placeholder="Para confirmar que sos vos" />
            </div>
          )}
        </div>
        <button type="submit" className="btn btn-dark" disabled={guardando}>
          {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          Guardar mis datos
        </button>
      </form>
    </section>
  );
}

// Una opción de tema: toda la tarjeta es un <label>, así que tocar en cualquier parte marca el
// radio (y se puede usar con teclado, porque el radio es un input real).
function OpcionTema({ nombreGrupo, elegida, alElegir, titulo, detalle, icono }) {
  return (
    <label className={`card p-3 tema-opcion ${elegida ? 'seleccionado' : ''}`}>
      <div className="d-flex align-items-center gap-3">
        {icono || <span className="tema-swatch" style={{ background: fondoDeMuestra(titulo) }} aria-hidden="true" />}
        <div className="flex-grow-1">
          <p className="fw-medium text-dark mb-0">{titulo}</p>
          {detalle && <p className="text-secondary mb-0" style={{ fontSize: 11.5 }}>{detalle}</p>}
        </div>
        <input type="radio" className="form-check-input" name={nombreGrupo} checked={elegida} onChange={alElegir} />
      </div>
    </label>
  );
}
