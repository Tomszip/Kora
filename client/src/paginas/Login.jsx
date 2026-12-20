// Pantalla de inicio de sesión.
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import EnlaceSuave from '../componentes/EnlaceSuave';
import { conTransicion } from '../utils/transicion';
import PanelAcceso from '../componentes/PanelAcceso';
import { iniciarSesion, limpiarError } from '../store/sesionSlice';

export default function Login() {
  const dispatch = useDispatch();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const { cargando, error } = useSelector((s) => s.sesion);

  // Un solo estado para todo el formulario: cada input actualiza su campo por el atributo "name".
  const [datos, setDatos] = useState({ email: '', contrasena: '' });
  const [errorLocal, setErrorLocal] = useState('');

  // Al salir de la pantalla se borra el error, para que no aparezca al volver.
  useEffect(() => () => dispatch(limpiarError()), [dispatch]);

  function cambiar(e) {
    setDatos({ ...datos, [e.target.name]: e.target.value });
  }

  async function enviar(e) {
    // Sin esto, el navegador recargaría la página al enviar el formulario.
    e.preventDefault();
    setErrorLocal('');
    if (!datos.email.trim() || !datos.contrasena) {
      setErrorLocal('Completá todos los campos.');
      return;
    }
    // dispatch de un thunk devuelve una promesa; unwrap() la resuelve con la respuesta o la rechaza
    // con el error, para poder decidir qué hacer acá.
    // Todo va dentro de un fundido (utils/transicion.js): el login se desvanece sobre el Dashboard.
    // Si el backend rechaza, la promesa falla, no hay fundido y se muestra el error.
    try {
      await conTransicion(async () => {
        await dispatch(iniciarSesion({ email: datos.email.trim(), contrasena: datos.contrasena })).unwrap();
        // Vuelve a la pantalla que quería ver antes de que lo mandaran al login, si había una.
        flushSync(() => navegar(ubicacion.state?.desde || '/dashboard', { replace: true }));
      });
    } catch {
      // El mensaje ya quedó en el estado de Redux (sesion.error) y se muestra abajo.
    }
  }

  const mensaje = errorLocal || error;

  return (
    <PanelAcceso
      titular="Todo lo que sabés de un cliente, en una sola pantalla."
      bajada="Conversaciones, contenidos y ficha del cliente. Sin saltar entre pestañas."
    >
      <div className="d-flex flex-column gap-1">
        <h1 className="k-auth-titulo">Entrá a tu cuenta</h1>
        <p className="mb-0 text-secondary" style={{ fontSize: 14 }}>Usá el correo con el que te registraste.</p>
      </div>

      {/* Renderizado condicional: con && el bloque solo aparece si la condición es verdadera. */}
      {mensaje && <div className="alert alert-danger py-2 mb-0" role="alert">{mensaje}</div>}

      <form className="d-flex flex-column gap-3" onSubmit={enviar} noValidate>
        <div>
          <label className="form-label" htmlFor="login-email">Correo</label>
          <input id="login-email" name="email" type="email" className="form-control" value={datos.email} onChange={cambiar}
            placeholder="tu@email.com" autoComplete="email" autoCapitalize="none" />
        </div>
        <div>
          <label className="form-label" htmlFor="login-contrasena">Contraseña</label>
          <input id="login-contrasena" name="contrasena" type="password" className="form-control" value={datos.contrasena}
            onChange={cambiar} placeholder="Tu contraseña" autoComplete="current-password" />
        </div>
        <button type="submit" className="btn btn-dark w-100 py-2" disabled={cargando}>
          {cargando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          {cargando ? 'Entrando…' : 'Iniciar sesión'}
        </button>
      </form>

      <p className="mb-0 text-center text-secondary" style={{ fontSize: 13 }}>
        ¿No tenés cuenta? <EnlaceSuave to="/registro">Registrate</EnlaceSuave>
      </p>
    </PanelAcceso>
  );
}
