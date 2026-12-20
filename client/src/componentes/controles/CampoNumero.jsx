// Campo de importe con el estilo del sitio: prefijo "$" y botones propios de sumar y restar, en
// lugar de las flechitas que el navegador dibuja dentro de <input type="number"> (que se ocultan
// por CSS). Mismo contrato que un input: name, value y onChange con target.name / target.value.
//
//   minimo → el menor valor aceptado (restar nunca baja de ahí; sumar desde vacío arranca ahí)
//   paso   → cuánto suman o restan los botones
import { formatearMoneda } from '../../utils/formato';

export default function CampoNumero({ id, name, value, onChange, minimo = 0, paso = 1, placeholder, ...resto }) {
  const numero = value === '' || value === null || value === undefined ? null : Number(value);

  function cambiarA(nuevo) {
    onChange({ target: { name, value: String(nuevo) } });
  }

  // Desde vacío, "+" pone el mínimo. Si no, suma el paso; "−" resta sin bajar del mínimo.
  const sumar = () => cambiarA(numero === null ? minimo : numero + paso);
  const restar = () => cambiarA(numero === null ? minimo : Math.max(minimo, numero - paso));

  return (
    <div className="k-numero">
      <span className="k-numero-prefijo" aria-hidden="true">$</span>
      <input
        id={id}
        name={name}
        type="number"
        inputMode="numeric"
        min={minimo}
        step={paso}
        className="form-control"
        value={value}
        // El signo menos, el "+" y la "e" (notación científica) son válidos en un type="number",
        // pero un importe nunca los lleva: se bloquean al tipear y, si llegan igual (pegando un
        // texto), se borran. Queda solo lo que es dígito o punto decimal.
        onChange={(e) => onChange({ target: { name, value: e.target.value.replace(/[^\d.]/g, '') } })}
        onKeyDown={(e) => { if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault(); }}
        placeholder={placeholder}
        {...resto}
      />
      <div className="k-numero-botones">
        <button type="button" onClick={sumar} aria-label={`Sumar ${formatearMoneda(paso)}`} tabIndex={-1}>
          <i className="bi bi-chevron-up" aria-hidden="true" />
        </button>
        <button type="button" onClick={restar} aria-label={`Restar ${formatearMoneda(paso)}`} tabIndex={-1}
          disabled={numero !== null && numero <= minimo}>
          <i className="bi bi-chevron-down" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
