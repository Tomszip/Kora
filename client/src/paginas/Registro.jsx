// Pantalla de registro. Las validaciones de acá son para avisar rápido; las que cuentan son las
// del backend, que se aplican igual aunque alguien se saltee este formulario.
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import EnlaceSuave from '../componentes/EnlaceSuave';
import { conTransicion } from '../utils/transicion';
import PanelAcceso from '../componentes/PanelAcceso';
import { limpiarError, registrarse } from '../store/sesionSlice';

export default function Registro() {
  const dispatch = useDispatch();
  const navegar = useNavigate();
  // useSelector lee del store de Redux: "cargando" y "error" los maneja el thunk registrarse.
  const { cargando, error } = useSelector((s) => s.sesion);
  const nombreSitio = useSelector((s) => s.sitio.configuracion?.nombreSitio) || 'Kora';

  // Un solo objeto de estado para los cuatro campos; "confirmar" no se manda al backend.
  const [datos, setDatos] = useState({ nombre: '', email: '', contrasena: '', confirmar: '' });
  const [errorLocal, setErrorLocal] = useState('');

  // El efecto no hace nada al montar: solo devuelve la limpieza, que corre al salir de la pantalla.
  // Así el error de un registro fallido no aparece después en el login.
  useEffect(() => () => dispatch(limpiarError()), [dispatch]);

  // Un único manejador para todos los inputs: [e.target.name] es una propiedad computada, así que
  // el atributo name de cada input dice qué campo actualizar. El spread (...datos) copia el resto.
  function cambiar(e) {
    setDatos({ ...datos, [e.target.name]: e.target.value });
  }

  async function enviar(e) {
    e.preventDefault();
    setErrorLocal('');
    if (!datos.nombre.trim() || !datos.email.trim() || !datos.contrasena || !datos.confirmar) {
      setErrorLocal('Completá todos los campos.');
      return;
    }
    if (datos.contrasena !== datos.confirmar) {
      setErrorLocal('Las contraseñas no coinciden.');
      return;
    }
    // 72 es el máximo que bcrypt tiene en cuenta: más allá de eso ignoraría los caracteres.
    if (datos.contrasena.length < 6 || datos.contrasena.length > 72) {
      setErrorLocal('La contraseña debe tener entre 6 y 72 caracteres.');
      return;
    }
    try {
      // unwrap() convierte el resultado del thunk en una promesa normal: si el backend rechaza
      // el registro, salta al catch. Si sale bien, el token ya quedó guardado en el store.
      await conTransicion(async () => {
        await dispatch(registrarse({ nombre: datos.nombre.trim(), email: datos.email.trim(), contrasena: datos.contrasena })).unwrap();
        flushSync(() => navegar('/dashboard', { replace: true }));
      });
    } catch {
      // El mensaje del backend (por ejemplo "Ese email ya está registrado.") queda en sesion.error.
    }
  }

  // Primero el error de la validación local; si no hay, el que devolvió el backend.
  const mensaje = errorLocal || error;

  return (
    // PanelAcceso es el marco compartido con el login (la animación roja a la izquierda); lo que va
    // adentro llega como children.
    <PanelAcceso
      titular="Empezá a ordenar tu cartera de clientes."
      bajada="Cargá tus clientes, registrá cada conversación y compartí contenido con el equipo."
    >
      <div className="d-flex flex-column gap-1">
        <h1 className="k-auth-titulo">Crear cuenta</h1>
        <p className="mb-0 text-secondary" style={{ fontSize: 14 }}>Registrate en {nombreSitio}.</p>
      </div>

      {mensaje && <div className="alert alert-danger py-2 mb-0" role="alert">{mensaje}</div>}

      <form className="d-flex flex-column gap-3" onSubmit={enviar} noValidate>
        <div>
          <label className="form-label" htmlFor="reg-nombre">Nombre completo</label>
          <input id="reg-nombre" name="nombre" type="text" className="form-control" value={datos.nombre} onChange={cambiar}
            placeholder="Juan Pérez" autoComplete="name" maxLength={100} />
        </div>
        <div>
          <label className="form-label" htmlFor="reg-email">Correo</label>
          <input id="reg-email" name="email" type="email" className="form-control" value={datos.email} onChange={cambiar}
            placeholder="tu@email.com" autoComplete="email" autoCapitalize="none" maxLength={150} />
        </div>
        <div>
          <label className="form-label" htmlFor="reg-contrasena">Contraseña</label>
          <input id="reg-contrasena" name="contrasena" type="password" className="form-control" value={datos.contrasena}
            onChange={cambiar} placeholder="Mínimo 6 caracteres" autoComplete="new-password" />
        </div>
        <div>
          <label className="form-label" htmlFor="reg-confirmar">Confirmar contraseña</label>
          <input id="reg-confirmar" name="confirmar" type="password" className="form-control" value={datos.confirmar}
            onChange={cambiar} placeholder="Repetí tu contraseña" autoComplete="new-password" />
        </div>
        <button type="submit" className="btn btn-dark w-100 py-2" disabled={cargando}>
          {cargando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          {cargando ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>

      <p className="mb-0 text-center text-secondary" style={{ fontSize: 13 }}>
        ¿Ya tenés cuenta? <EnlaceSuave to="/login">Iniciá sesión</EnlaceSuave>
      </p>
    </PanelAcceso>
  );
}
