// El panel de marca de las pantallas de acceso (login y registro), con la red animada de fondo.
// Es un componente reutilizable: cada pantalla le pasa su frase por props y el formulario como
// "children" (lo que va entre <PanelAcceso> y </PanelAcceso>).
import { useSelector } from 'react-redux';
import RedLogin from './RedLogin';

export default function PanelAcceso({ titular, bajada, children }) {
  const nombreSitio = useSelector((s) => s.sitio.configuracion?.nombreSitio) || 'Kora';

  return (
    <div className="k-auth">
      <div className="k-auth-panel">
        <RedLogin />
        <div className="k-auth-marca">
          <div className="k-logo">{nombreSitio.charAt(0).toUpperCase()}</div>
          <span>{nombreSitio}</span>
        </div>
        <div className="k-auth-cuerpo">
          <p className="k-auth-claim k-revela">{titular}</p>
          <p className="k-auth-sub k-revela k-revela-2">{bajada}</p>
        </div>
        <span className="k-auth-foot k-revela k-revela-3">Sistema de gestión de clientes</span>
      </div>

      <main className="k-auth-form">
        <div className="d-flex flex-column gap-3">{children}</div>
      </main>
    </div>
  );
}
