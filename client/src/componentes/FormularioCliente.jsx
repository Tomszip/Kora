// Formulario de alta y edición de clientes. Es un componente "hijo" sin acceso a la API: recibe
// todo por props y avisa al padre con callbacks.
//   cliente     → el cliente a editar, o null si es uno nuevo
//   guardando   → si el padre está esperando la respuesta (deshabilita el botón)
//   alGuardar   → función del padre que recibe los datos del formulario
//   alCancelar  → función del padre para cerrarlo
// Es el equivalente a @Input() y @Output() de Angular.
import { useState } from 'react';

export const ESTADOS = [
  { valor: 'nuevo', texto: 'Nuevo' },
  { valor: 'activo', texto: 'Activo' },
  { valor: 'pendiente', texto: 'Pendiente' },
  { valor: 'inactivo', texto: 'Inactivo' },
];

// Fecha de hoy en Argentina, en el formato de <input type="date"> (AAAA-MM-DD). 'en-CA' es un
// truco conocido: ese idioma formatea las fechas justamente así.
function hoy() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
}

// Pasa un cliente de la API a los valores del formulario. Los inputs controlados no pueden
// recibir null (React avisa que pasaría de "no controlado" a "controlado"): se usa ''.
function valoresIniciales(cliente) {
  return {
    nombre: cliente?.nombre ?? '',
    email: cliente?.email ?? '',
    telefono: cliente?.telefono ?? '',
    empresa: cliente?.empresa ?? '',
    ubicacion: cliente?.ubicacion ?? '',
    estado: cliente?.estado ?? 'nuevo',
    valorNegocios: cliente?.valorNegocios ?? '',
    ultimoContacto: cliente?.ultimoContacto ?? '',
  };
}

export default function FormularioCliente({ cliente, guardando, alGuardar, alCancelar }) {
  // El estado inicial se calcula una sola vez, al montar. Para editar otro cliente, el padre le
  // cambia la "key" al formulario y React lo vuelve a montar desde cero con los datos nuevos.
  const [datos, setDatos] = useState(() => valoresIniciales(cliente));
  const [error, setError] = useState('');

  // Un solo manejador para todos los campos: usa el atributo name del input como clave.
  function cambiar(e) {
    const { name, value } = e.target;
    // Forma funcional de setState: recibe el valor anterior. Es la forma segura cuando el estado
    // nuevo depende del viejo.
    setDatos((anterior) => ({ ...anterior, [name]: value }));
  }

  function enviar(e) {
    e.preventDefault(); // sin esto, el navegador recargaría la página al enviar el formulario
    setError('');
    if (!datos.nombre.trim() || !datos.email.trim() || !datos.telefono.trim() || !datos.empresa.trim()) {
      setError('Nombre, email, teléfono y empresa son obligatorios.');
      return;
    }
    alGuardar({
      ...datos,
      nombre: datos.nombre.trim(),
      email: datos.email.trim(),
      telefono: datos.telefono.trim(),
      empresa: datos.empresa.trim(),
      ubicacion: datos.ubicacion.trim(),
    });
  }

  const titulo = cliente ? 'Editar cliente' : 'Nuevo cliente';

  return (
    <section className="card p-4 mb-4" aria-labelledby="titulo-form-cliente">
      <h2 className="h6 mb-3" id="titulo-form-cliente">{titulo}</h2>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      <form onSubmit={enviar} noValidate>
        <div className="row g-3 mb-3">
          <Campo id="cli-nombre" etiqueta="Nombre" className="col-12 col-md-6">
            <input id="cli-nombre" name="nombre" type="text" className="form-control" value={datos.nombre}
              onChange={cambiar} placeholder="Nombre completo" maxLength={100} autoComplete="off" autoFocus />
          </Campo>
          <Campo id="cli-email" etiqueta="Email" className="col-12 col-md-6">
            <input id="cli-email" name="email" type="email" className="form-control" value={datos.email}
              onChange={cambiar} placeholder="email@ejemplo.com" maxLength={150} autoCapitalize="none" autoComplete="off" />
          </Campo>
          <Campo id="cli-telefono" etiqueta="Teléfono" className="col-12 col-md-6">
            <input id="cli-telefono" name="telefono" type="tel" className="form-control" value={datos.telefono}
              onChange={cambiar} placeholder="+54 11 1234-5678" maxLength={30} autoComplete="off" />
          </Campo>
          <Campo id="cli-empresa" etiqueta="Empresa" className="col-12 col-md-6">
            <input id="cli-empresa" name="empresa" type="text" className="form-control" value={datos.empresa}
              onChange={cambiar} placeholder="Nombre de la empresa" maxLength={100} autoComplete="off" />
          </Campo>
          <Campo id="cli-ubicacion" etiqueta="Ubicación" opcional className="col-12">
            <input id="cli-ubicacion" name="ubicacion" type="text" className="form-control" value={datos.ubicacion}
              onChange={cambiar} placeholder="Ciudad, país" maxLength={100} autoComplete="off" />
          </Campo>

          <Campo id="cli-estado" etiqueta="Estado" className="col-12 col-md-4">
            <select id="cli-estado" name="estado" className="form-select" value={datos.estado} onChange={cambiar}>
              {ESTADOS.map((e) => <option key={e.valor} value={e.valor}>{e.texto}</option>)}
            </select>
          </Campo>
          <Campo id="cli-valor" etiqueta="Valor de negocios" opcional className="col-12 col-md-4">
            <input id="cli-valor" name="valorNegocios" type="number" min="0" step="1000" inputMode="numeric"
              className="form-control" value={datos.valorNegocios} onChange={cambiar} placeholder="125000" />
          </Campo>
          <Campo id="cli-contacto" etiqueta="Último contacto" opcional className="col-12 col-md-4">
            <input id="cli-contacto" name="ultimoContacto" type="date" className="form-control" max={hoy()}
              value={datos.ultimoContacto} onChange={cambiar} />
          </Campo>
        </div>

        <div className="d-flex gap-2">
          <button type="submit" className="btn btn-dark" disabled={guardando}>
            {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {cliente ? 'Guardar cambios' : 'Crear cliente'}
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={alCancelar}>Cancelar</button>
        </div>
      </form>
    </section>
  );
}

// "children" es la prop especial con lo que va entre la etiqueta de apertura y la de cierre:
// <Campo ...><input /></Campo>. Sirve para envolver contenido (en Angular, <ng-content>).
function Campo({ id, etiqueta, opcional, className, children }) {
  return (
    <div className={className}>
      <label className="form-label" htmlFor={id}>
        {etiqueta} {opcional && <span className="text-secondary fw-normal">(opcional)</span>}
      </label>
      {children}
    </div>
  );
}
