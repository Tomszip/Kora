// Componente raíz: carga los datos globales al arrancar y define qué pantalla corresponde a cada URL.
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';

import { cargarConfiguracion } from './store/sitioSlice';
import { validarSesion } from './store/sesionSlice';
import { useTemaActivo } from './hooks/useTemaActivo';

import RutaProtegida from './rutas/RutaProtegida';
import MainLayout from './layout/MainLayout';
import Cargando from './componentes/Cargando';
import Login from './paginas/Login';
import Registro from './paginas/Registro';
import SitioNoDisponible from './paginas/SitioNoDisponible';
import Configuracion from './paginas/Configuracion';
import Perfil from './paginas/Perfil';
import CartelesTitulo from './componentes/controles/CartelesTitulo';
import Dashboard from './paginas/Dashboard';
import Clientes from './paginas/Clientes';
import Conversaciones from './paginas/Conversaciones';
import Contenidos from './paginas/Contenidos';
import Usuarios from './paginas/Usuarios';
import Categorias from './paginas/Categorias';
import Moderacion from './paginas/Moderacion';

export default function App() {
  const dispatch = useDispatch();
  const { estado, configuracion } = useSelector((s) => s.sitio);
  const token = useSelector((s) => s.sesion.token);
  const validada = useSelector((s) => s.sesion.validada);

  useTemaActivo();

  // Con [] como dependencias, el efecto corre una sola vez: al montar la app (como ngOnInit).
  useEffect(() => {
    dispatch(cargarConfiguracion());
  }, [dispatch]);

  // Si al abrir la página ya había una sesión guardada, se confirma con el backend.
  useEffect(() => {
    if (token && !validada) dispatch(validarSesion());
  }, [token, validada, dispatch]);

  if (estado === 'cargando') return <Cargando pantallaCompleta />;
  // Sin API (servidor apagado) o sin instalar, no tiene sentido mostrar el login.
  if (estado === 'error' || !configuracion?.instalado) return <SitioNoDisponible />;

  return (
    <>
      {/* Carteles con el estilo del sitio para todos los title (ver el componente). */}
      <CartelesTitulo />
      <Routes>
        <Route path="/login" element={token ? <Navigate to="/dashboard" replace /> : <Login />} />
        <Route path="/registro" element={token ? <Navigate to="/dashboard" replace /> : <Registro />} />

        {/* Rutas anidadas: RutaProtegida decide si se puede pasar, MainLayout dibuja el menú y la
            barra, y la página hija aparece en el <Outlet /> de cada uno. */}
        <Route element={<RutaProtegida />}>
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/conversaciones" element={<Conversaciones />} />
            <Route path="/clientes" element={<Clientes />} />
            <Route path="/contenidos" element={<Contenidos />} />
            <Route path="/perfil" element={<Perfil />} />

            <Route element={<RutaProtegida soloAdmin />}>
              <Route path="/usuarios" element={<Usuarios />} />
              <Route path="/categorias" element={<Categorias />} />
              <Route path="/moderacion" element={<Moderacion />} />
              <Route path="/configuracion" element={<Configuracion />} />
            </Route>
          </Route>
        </Route>

        {/* Cualquier otra URL: al dashboard (y de ahí al login si no hay sesión). */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  );
}
