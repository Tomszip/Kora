// Mi perfil: todo lo personal de la cuenta en un solo lugar. Se entra tocando el usuario al pie
// del menú lateral.
//   - Datos personales: nombre y email (PUT /auth/perfil).
//   - Contraseña: cambiarla pidiendo la actual (el mismo endpoint).
//   - Mi tema: cómo ve el sitio esta persona (PUT /temas/mio).
//   - Sesión: salir de la cuenta en este equipo.
// Cada tarjeta tiene sus propios mensajes de error y éxito, para que no se mezclen.
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { api, mensajeDeError } from '../api/cliente';
import { actualizarUsuario, cerrarSesion } from '../store/sesionSlice';
import { miTemaActualizado } from '../store/sitioSlice';
import { iniciales } from '../utils/formato';
import { conTransicion } from '../utils/transicion';
import OpcionTema from '../componentes/OpcionTema';

export default function Perfil() {
  const usuario = useSelector((s) => s.sesion.usuario);
  const esAdmin = usuario?.rol === 'admin';

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 mb-1">Mi perfil</h1>
        <p className="text-secondary mb-0">Tus datos, tu contraseña y cómo querés ver el sitio.</p>
      </div>

      <section className="card p-4 mb-4 k-perfil-cabecera" aria-label="Resumen de la cuenta">
        <div className="k-avatar k-perfil-avatar">{iniciales(usuario?.nombre)}</div>
        <div style={{ minWidth: 0 }}>
          <p className="h5 mb-1 text-truncate">{usuario?.nombre}</p>
          <p className="text-secondary mb-2 text-truncate">{usuario?.email}</p>
          <div className="d-flex gap-2 flex-wrap">
            <span className={`k-tag ${esAdmin ? 'k-tag-accent' : 'k-tag-neutral'}`}>{esAdmin ? 'Administrador' : 'Usuario'}</span>
            <span className="k-tag k-tag-ok">Cuenta activa</span>
          </div>
        </div>
      </section>

      <div className="row g-4">
        <div className="col-12 col-lg-6"><DatosPersonales /></div>
        <div className="col-12 col-lg-6"><CambiarContrasena /></div>
        <div className="col-12 col-lg-6"><MiTema /></div>
        <div className="col-12 col-lg-6"><Sesion /></div>
      </div>
    </>
  );
}

// Nombre y email. Cambiar el email (con el que se entra) pide la contraseña actual; el nombre no.
function DatosPersonales() {
  const dispatch = useDispatch();
  const usuario = useSelector((s) => s.sesion.usuario);
  const [datos, setDatos] = useState({ nombre: usuario?.nombre ?? '', email: usuario?.email ?? '', contrasenaActual: '' });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null); // { tipo: 'error' | 'exito', texto }

  // Derivado: la contraseña actual solo se pide si cambia el email.
  const cambiaEmail = datos.email.trim().toLowerCase() !== (usuario?.email ?? '').toLowerCase();
  const sinCambios = datos.nombre.trim() === usuario?.nombre && !cambiaEmail;

  const cambiar = (e) => setDatos((anterior) => ({ ...anterior, [e.target.name]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    setMensaje(null);
    if (!datos.nombre.trim() || !datos.email.trim()) return setMensaje({ tipo: 'error', texto: 'El nombre y el email son obligatorios.' });
    if (cambiaEmail && !datos.contrasenaActual) {
      return setMensaje({ tipo: 'error', texto: 'Para cambiar el email, escribí tu contraseña actual.' });
    }
    setGuardando(true);
    try {
      const cuerpo = { nombre: datos.nombre.trim(), email: datos.email.trim() };
      if (cambiaEmail) cuerpo.contrasenaActual = datos.contrasenaActual;
      const { data } = await api.put('/auth/perfil', cuerpo);
      // Se actualiza la sesión en Redux: el nombre del menú cambia al instante.
      dispatch(actualizarUsuario({ nombre: data.usuario.nombre, email: data.usuario.email }));
      setDatos({ nombre: data.usuario.nombre, email: data.usuario.email, contrasenaActual: '' });
      setMensaje({ tipo: 'exito', texto: 'Tus datos quedaron guardados.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDeError(err, 'No se pudieron guardar tus datos.') });
    }
    setGuardando(false);
  }

  return (
    <section className="card p-4 h-100" aria-labelledby="titulo-datos">
      <h2 className="h6 mb-1" id="titulo-datos"><i className="bi bi-person me-2" aria-hidden="true" />Datos personales</h2>
      <p className="text-secondary small mb-3">El email es con el que entrás al sitio.</p>
      <Mensaje mensaje={mensaje} />
      <form onSubmit={guardar} noValidate className="d-flex flex-column gap-3">
        <div>
          <label className="form-label" htmlFor="perfil-nombre">Nombre</label>
          <input id="perfil-nombre" name="nombre" className="form-control" value={datos.nombre}
            onChange={cambiar} maxLength={100} autoComplete="name" />
        </div>
        <div>
          <label className="form-label" htmlFor="perfil-email">Email</label>
          <input id="perfil-email" name="email" type="email" className="form-control" value={datos.email}
            onChange={cambiar} maxLength={150} autoComplete="email" autoCapitalize="none" />
        </div>
        {cambiaEmail && (
          <div>
            <label className="form-label" htmlFor="perfil-actual-email">Contraseña actual</label>
            <input id="perfil-actual-email" name="contrasenaActual" type="password" className="form-control"
              value={datos.contrasenaActual} onChange={cambiar} autoComplete="current-password" placeholder="Para confirmar que sos vos" />
          </div>
        )}
        <button type="submit" className="btn btn-dark align-self-start" disabled={guardando || sinCambios}>
          {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          Guardar datos
        </button>
      </form>
    </section>
  );
}

function CambiarContrasena() {
  const usuario = useSelector((s) => s.sesion.usuario);
  const VACIO = { actual: '', nueva: '', confirmar: '' };
  const [datos, setDatos] = useState(VACIO);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const cambiar = (e) => setDatos((anterior) => ({ ...anterior, [e.target.name]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    setMensaje(null);
    if (!datos.actual || !datos.nueva || !datos.confirmar) return setMensaje({ tipo: 'error', texto: 'Completá los tres campos.' });
    if (datos.nueva.length < 6 || datos.nueva.length > 72) {
      return setMensaje({ tipo: 'error', texto: 'La contraseña nueva debe tener entre 6 y 72 caracteres.' });
    }
    if (datos.nueva !== datos.confirmar) return setMensaje({ tipo: 'error', texto: 'Las contraseñas nuevas no coinciden.' });
    if (datos.nueva === datos.actual) return setMensaje({ tipo: 'error', texto: 'La contraseña nueva tiene que ser distinta de la actual.' });

    setGuardando(true);
    try {
      // El endpoint pide también nombre y email: van los de la sesión, sin cambios.
      await api.put('/auth/perfil', {
        nombre: usuario.nombre, email: usuario.email, contrasenaActual: datos.actual, contrasenaNueva: datos.nueva,
      });
      setDatos(VACIO);
      setMensaje({ tipo: 'exito', texto: 'Tu contraseña nueva quedó guardada. La próxima vez entrá con ella.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDeError(err, 'No se pudo cambiar la contraseña.') });
    }
    setGuardando(false);
  }

  return (
    <section className="card p-4 h-100" aria-labelledby="titulo-contrasena">
      <h2 className="h6 mb-1" id="titulo-contrasena"><i className="bi bi-key me-2" aria-hidden="true" />Contraseña</h2>
      <p className="text-secondary small mb-3">Entre 6 y 72 caracteres. Se guarda cifrada: nadie puede verla, ni el administrador.</p>
      <Mensaje mensaje={mensaje} />
      <form onSubmit={guardar} noValidate className="d-flex flex-column gap-3">
        <div>
          <label className="form-label" htmlFor="perfil-actual">Contraseña actual</label>
          <input id="perfil-actual" name="actual" type="password" className="form-control" value={datos.actual}
            onChange={cambiar} autoComplete="current-password" />
        </div>
        <div className="row g-3">
          <div className="col-12 col-sm-6">
            <label className="form-label" htmlFor="perfil-nueva">Nueva</label>
            <input id="perfil-nueva" name="nueva" type="password" className="form-control" value={datos.nueva}
              onChange={cambiar} autoComplete="new-password" placeholder="Mínimo 6 caracteres" />
          </div>
          <div className="col-12 col-sm-6">
            <label className="form-label" htmlFor="perfil-confirmar">Repetir la nueva</label>
            <input id="perfil-confirmar" name="confirmar" type="password" className="form-control" value={datos.confirmar}
              onChange={cambiar} autoComplete="new-password" />
          </div>
        </div>
        <button type="submit" className="btn btn-dark align-self-start" disabled={guardando}>
          {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          Cambiar contraseña
        </button>
      </form>
    </section>
  );
}

// El tema propio. null significa "usar el del sitio".
function MiTema() {
  const dispatch = useDispatch();
  const configuracion = useSelector((s) => s.sitio.configuracion);
  const [temas, setTemas] = useState(null);
  const [miTemaId, setMiTemaId] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  // Dos pedidos que la tarjeta necesita juntos: Promise.all los lanza en paralelo y espera a los
  // dos (es el forkJoin de RxJS que usábamos en Angular).
  useEffect(() => {
    const control = new AbortController();
    Promise.all([
      api.get('/temas', { signal: control.signal }),
      api.get('/temas/mio', { signal: control.signal }),
    ])
      .then(([{ data: lista }, { data: mio }]) => {
        setTemas(lista);
        setMiTemaId(mio.esPersonal ? mio.tema.id : null);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setTemas([]);
        setMensaje({ tipo: 'error', texto: mensajeDeError(err, 'No se pudieron cargar los temas.') });
      });
    return () => control.abort();
  }, []);

  async function guardar() {
    setMensaje(null);
    setGuardando(true);
    try {
      const { data } = await api.put('/temas/mio', { temaId: miTemaId });
      dispatch(miTemaActualizado(data)); // useTemaActivo cambia la hoja de estilos con un fundido
      setMensaje({ tipo: 'exito', texto: miTemaId === null ? 'Listo, volvés a usar el tema del sitio.' : 'Tu tema quedó guardado.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDeError(err, 'No se pudo guardar tu tema.') });
    }
    setGuardando(false);
  }

  return (
    <section className="card p-4 h-100 d-flex flex-column" aria-labelledby="titulo-mi-tema">
      <h2 className="h6 mb-1" id="titulo-mi-tema"><i className="bi bi-palette me-2" aria-hidden="true" />Mi tema</h2>
      <p className="text-secondary small mb-3">Solo cambia cómo ves el sitio vos. No afecta a los demás usuarios.</p>
      <Mensaje mensaje={mensaje} />
      {temas === null ? (
        <p className="text-secondary small" aria-busy="true">Cargando temas…</p>
      ) : (
        <div className="d-flex flex-column gap-2 mb-4" role="radiogroup" aria-label="Mi tema">
          <OpcionTema nombreGrupo="mi-tema" elegida={miTemaId === null} alElegir={() => setMiTemaId(null)}
            titulo="Usar el tema del sitio" detalle={`Ahora mismo: ${configuracion?.temaActivo?.nombre || 'el del sitio'}`}
            icono={<div className="k-tile tema-swatch"><i className="bi bi-building" /></div>} />
          {temas.map((t) => (
            <OpcionTema key={t.id} nombreGrupo="mi-tema" elegida={miTemaId === t.id} alElegir={() => setMiTemaId(t.id)} titulo={t.nombre} />
          ))}
        </div>
      )}
      <button className="btn btn-dark align-self-start mt-auto" onClick={guardar} disabled={guardando || temas === null}>
        {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
        Guardar mi tema
      </button>
    </section>
  );
}

function Sesion() {
  const dispatch = useDispatch();
  const navegar = useNavigate();

  // Igual que el botón del menú: con fundido y sin recordar esta pantalla para el próximo usuario.
  function salir() {
    conTransicion(() => flushSync(() => {
      dispatch(cerrarSesion({ voluntaria: true }));
      navegar('/login', { replace: true });
    }));
  }

  return (
    <section className="card p-4 h-100 d-flex flex-column" aria-labelledby="titulo-sesion">
      <h2 className="h6 mb-1" id="titulo-sesion"><i className="bi bi-shield-lock me-2" aria-hidden="true" />Sesión</h2>
      <p className="text-secondary small mb-3">
        Tu sesión dura un día en este navegador. Si usaste una computadora compartida, cerrala al terminar.
      </p>
      <ul className="text-secondary small ps-3 mb-4">
        <li>¿Olvidaste tu contraseña? El administrador puede ponerte una nueva desde Usuarios.</li>
        <li>Si cambiás tu email, la próxima vez entrás con el nuevo.</li>
      </ul>
      <button className="btn btn-outline-danger align-self-start mt-auto" onClick={salir}>
        <i className="bi bi-box-arrow-left me-1" aria-hidden="true" />Cerrar sesión
      </button>
    </section>
  );
}

function Mensaje({ mensaje }) {
  if (!mensaje) return null;
  return mensaje.tipo === 'error'
    ? <div className="alert alert-danger py-2 small" role="alert">{mensaje.texto}</div>
    : <div className="alert alert-success py-2 small" role="status">{mensaje.texto}</div>;
}
