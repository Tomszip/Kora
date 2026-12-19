// Marco de todas las pantallas con sesión: menú lateral, barra superior y la página del momento.
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../componentes/Sidebar';
import Navbar from '../componentes/Navbar';
import OndasFondo from '../componentes/OndasFondo';
import { cargarMiTema } from '../store/sitioSlice';
import { usePantallaAngosta } from '../hooks/usePantallaAngosta';

export default function MainLayout() {
  const dispatch = useDispatch();

  // El estado "menú contraído" vive acá, en el padre, porque lo necesitan dos lugares: el Sidebar
  // (para achicarse) y el contenido (para correrse). Esto en React se llama "levantar el estado":
  // el padre lo guarda y se lo pasa a los hijos por props.
  const [menuContraido, setMenuContraido] = useState(false);

  // En el celular el menú no ocupa lugar fijo: es un panel que se abre con el botón ☰ de la barra
  // superior. Ahí "contraído" no aplica (el panel muestra los textos completos).
  const angosta = usePantallaAngosta();
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const contraido = !angosta && menuContraido;
  const cerrarMenuMovil = () => setMenuMovilAbierto(false);

  // Si se pasa a pantalla ancha (o cambia la página por otro camino, como el buscador) el panel se
  // cierra solo, para no quedar abierto tapando todo.
  const { pathname } = useLocation();
  useEffect(() => {
    setMenuMovilAbierto(false);
  }, [angosta, pathname]);

  // Al entrar con sesión se pide el tema personal (necesita token, por eso no se pide al arrancar
  // la app junto con la configuración del sitio).
  useEffect(() => {
    dispatch(cargarMiTema());
  }, [dispatch]);

  // Escape cierra el panel. El listener se agrega solo mientras está abierto y se saca al cerrarlo.
  useEffect(() => {
    if (!menuMovilAbierto) return;
    const alTeclear = (e) => { if (e.key === 'Escape') setMenuMovilAbierto(false); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [menuMovilAbierto]);

  return (
    <div className="k-shell">
      {/* El mismo fondo de ondas del login, con los colores del tema activo. */}
      <OndasFondo variante="app" />
      {/* El hijo no cambia el estado directamente: llama a la función que recibió por props. */}
      <Sidebar contraido={contraido} alAlternar={() => setMenuContraido((c) => !c)}
        movil={angosta} abierto={menuMovilAbierto} alCerrar={cerrarMenuMovil} />
      {/* Fondo oscuro detrás del panel en el celular: tocarlo cierra el menú. Es un <button> (y no
          un <div> con onClick) para que también funcione con teclado y lector de pantalla. */}
      {angosta && menuMovilAbierto && (
        <button type="button" className="k-menu-fondo" onClick={cerrarMenuMovil} aria-label="Cerrar menú" tabIndex={-1} />
      )}
      <div className={`k-main ${contraido ? 'collapsed' : ''}`}>
        <Navbar alAbrirMenu={angosta ? () => setMenuMovilAbierto(true) : null} />
        <main className="k-page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
