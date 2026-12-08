// Equivale al AuthGuard de Angular. Envuelve las rutas que necesitan sesión: si no hay, manda al
// login; si hay que ser admin y no lo es, manda al dashboard.
//
// Importante: esto es solo comodidad para el usuario (no mostrarle pantallas que no puede usar).
// La seguridad real está en el backend, que rechaza cada pedido sin token (401) o sin permiso (403).
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Cargando from '../componentes/Cargando';

export default function RutaProtegida({ soloAdmin = false }) {
  const { token, usuario, validada, salidaVoluntaria } = useSelector((s) => s.sesion);
  const ubicacion = useLocation();

  // Hay una sesión guardada pero el backend todavía no confirmó que siga sirviendo.
  if (token && !validada) return <Cargando pantallaCompleta />;

  if (!token) {
    // "state" guarda a dónde quería ir, para volver ahí después de iniciar sesión (por ejemplo, si
    // le venció el token en medio de una pantalla). Si cerró sesión a propósito no se guarda nada:
    // el próximo que entre, que puede ser otra persona, tiene que empezar en el Dashboard.
    const estado = salidaVoluntaria ? undefined : { desde: ubicacion.pathname };
    return <Navigate to="/login" replace state={estado} />;
  }

  if (soloAdmin && usuario?.rol !== 'admin') return <Navigate to="/dashboard" replace />;

  // <Outlet /> dibuja la ruta hija que coincidió con la URL.
  return <Outlet />;
}
