// Un <Link> de React Router que cambia de pantalla con fundido (ver hooks/useNavegarSuave.js).
// Sigue siendo un <a href> de verdad: Ctrl+clic, clic del medio o "abrir en otra pestaña" funcionan
// como en cualquier enlace, porque en esos casos se deja actuar al navegador.
import { Link } from 'react-router-dom';
import { useNavegarSuave } from '../hooks/useNavegarSuave';

export default function EnlaceSuave({ to, onClick, ...resto }) {
  const navegarSuave = useNavegarSuave();

  function alClic(e) {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navegarSuave(to);
  }

  return <Link to={to} onClick={alClic} {...resto} />;
}
