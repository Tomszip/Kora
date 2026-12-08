// ABM de usuarios (solo admin). La consigna pide que el administrador gestione el ABM de usuarios.
// Reglas que también valida el backend: un admin no puede quitarse el rol, desactivarse ni
// borrarse a sí mismo (así el sistema nunca se queda sin administradores).
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { api, mensajeDeError } from '../api/cliente';
import { useDatos } from '../hooks/useDatos';
import { actualizarUsuario } from '../store/sesionSlice';
import { formatearFechaHora, inicial } from '../utils/formato';

export default function Usuarios() {
  const dispatch = useDispatch();
  const yo = useSelector((s) => s.sesion.usuario); // el admin logueado, para reconocer su propia fila
  const { datos: usuarios, setDatos: setUsuarios, cargando, error, setError } = useDatos('/usuarios', []);
  const [formulario, setFormulario] = useState(null); // null · 'nuevo' · usuario a editar
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(''); // mensaje verde de confirmación (el error va aparte)
  const [filtros, setFiltros] = useState({ texto: '', rol: '', estado: '' });

  // Estado derivado: filtros y totales se calculan en cada render a partir de la lista.
  const termino = filtros.texto.trim().toLowerCase();
  const filtrados = usuarios.filter((u) =>
    (!termino || `${u.nombre} ${u.email}`.toLowerCase().includes(termino))
    && (!filtros.rol || u.rol === filtros.rol)
    && (!filtros.estado || u.estado === filtros.estado));
  const totales = {
    usuarios: usuarios.length,
    admins: usuarios.filter((u) => u.rol === 'admin').length,
    activos: usuarios.filter((u) => u.estado === 'activo').length,
  };

  // Mismo patrón que un formulario: el name del input o select dice qué filtro cambia. Se usa la
  // forma con función (anterior => ...) porque el nuevo estado depende del anterior.
  function cambiarFiltro(e) {
    setFiltros((anterior) => ({ ...anterior, [e.target.name]: e.target.value }));
  }

  async function guardar(valores) {
    setGuardando(true);
    setError('');
    setAviso('');
    try {
      if (formulario === 'nuevo') {
        // El alta la hace el admin con una contraseña inicial (que el backend guarda con bcrypt);
        // la cuenta nueva queda arriba de la lista.
        const { data } = await api.post('/usuarios', valores);
        setUsuarios((lista) => [data, ...lista]);
        setAviso(`Se creó la cuenta de ${data.nombre}. Pasale su email y la contraseña inicial.`);
      } else {
        const { data } = await api.put(`/usuarios/${formulario.id}`, valores);
        setUsuarios((lista) => lista.map((u) => (u.id === data.id ? data : u)));
        // Si el admin se editó a sí mismo, también se actualiza la sesión en Redux: así el nombre
        // del menú y de la barra cambian sin volver a iniciar sesión.
        if (data.id === yo.id) dispatch(actualizarUsuario({ nombre: data.nombre, email: data.email }));
        setAviso(valores.contrasena ? `Se guardaron los cambios y la contraseña nueva de ${data.nombre}.` : 'Se guardaron los cambios.');
      }
      setFormulario(null);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar el usuario.'));
    }
    setGuardando(false);
  }

  // Borrar una cuenta borra en cascada todo lo suyo (clientes, conversaciones, mensajes, contenidos
  // y lo compartido) y el backend también borra sus archivos del disco. Por eso el aviso es explícito.
  async function eliminar(usuario) {
    const extra = usuario.cantidadContenidos > 0 ? `, sus ${usuario.cantidadContenidos} contenido(s)` : '';
    if (!window.confirm(`¿Eliminar la cuenta de ${usuario.nombre}? Se borran también sus clientes, conversaciones${extra} y archivos. No se puede deshacer.`)) return;
    setError('');
    setAviso('');
    try {
      await api.delete(`/usuarios/${usuario.id}`);
      setUsuarios((lista) => lista.filter((u) => u.id !== usuario.id));
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar el usuario.'));
    }
  }

  return (
    <>
      <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap mb-4">
        <div>
          <h1 className="h3 mb-1">Usuarios</h1>
          <p className="text-secondary mb-0">Las cuentas del sitio: alta, roles, estado y baja.</p>
        </div>
        <button className="btn btn-dark btn-sm" onClick={() => setFormulario('nuevo')}>
          <i className="bi bi-person-plus me-1" />Nuevo usuario
        </button>
      </div>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      {aviso && <div className="alert alert-success py-2" role="status">{aviso}</div>}

      {formulario && (
        <FormularioUsuario key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
          usuario={formulario === 'nuevo' ? null : formulario} esYo={formulario !== 'nuevo' && formulario.id === yo.id}
          guardando={guardando} alGuardar={guardar} alCancelar={() => setFormulario(null)} />
      )}

      {/* Totales del panel: salen de la misma lista (estado derivado), sin otro pedido a la API. */}
      <section className="k-stats mb-4" style={{ '--cols': 3 }} aria-label="Resumen de usuarios">
        <div className="k-stat"><p className="k-stat-label">Usuarios</p><p className="k-stat-value k-num">{totales.usuarios}</p><p className="k-stat-note">Cuentas registradas</p></div>
        <div className="k-stat"><p className="k-stat-label">Administradores</p><p className="k-stat-value k-num">{totales.admins}</p><p className="k-stat-note">Con acceso a este panel</p></div>
        <div className="k-stat"><p className="k-stat-label">Activos</p><p className="k-stat-value k-num">{totales.activos}</p><p className="k-stat-note">Pueden iniciar sesión</p></div>
      </section>

      <div className="k-toolbar flex-wrap">
        <div className="k-search flex-grow-1" style={{ minWidth: 200, maxWidth: 360 }}>
          <i className="bi bi-search k-search-icono" aria-hidden="true" />
          <input type="search" name="texto" className="k-search-input" placeholder="Buscar por nombre o email"
            aria-label="Buscar usuarios" value={filtros.texto} onChange={cambiarFiltro} />
        </div>
        <select name="rol" className="form-select form-select-sm" style={{ maxWidth: 170 }} value={filtros.rol}
          onChange={cambiarFiltro} aria-label="Filtrar por rol">
          <option value="">Todos los roles</option>
          <option value="admin">Administradores</option>
          <option value="usuario">Usuarios</option>
        </select>
        <select name="estado" className="form-select form-select-sm" style={{ maxWidth: 170 }} value={filtros.estado}
          onChange={cambiarFiltro} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
        </select>
        {!cargando && <span className="text-secondary small">{filtrados.length} de {usuarios.length}</span>}
      </div>

      {cargando ? (
        <div className="card k-skeleton" aria-busy="true" aria-label="Cargando usuarios">
          {[1, 2, 3, 4].map((i) => (
            <div className="k-skel-row" key={i}><span className="k-skel k-skel-avatar" /><span className="k-skel k-skel-line" /></div>
          ))}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-responsive">
            <table className="table k-tabla k-tabla-fija k-tabla-movil align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4 py-3" scope="col">Usuario</th>
                  <th className="py-3" scope="col" style={{ width: 120 }}>Rol</th>
                  <th className="py-3" scope="col" style={{ width: 110 }}>Estado</th>
                  <th className="py-3 d-none d-lg-table-cell" scope="col" style={{ width: 130 }}>Publicaciones</th>
                  <th className="py-3 d-none d-xl-table-cell" scope="col" style={{ width: 170 }}>Último acceso</th>
                  <th className="pe-3 py-3 text-end" scope="col" style={{ width: 96 }}><span className="visually-hidden">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((u) => {
                  const esYo = u.id === yo.id;
                  return (
                    <tr key={u.id}>
                      <td className="ps-4 py-3">
                        <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
                          <div className="k-avatar" style={{ width: 34, height: 34, fontSize: 13 }} aria-hidden="true">{inicial(u.nombre)}</div>
                          <div style={{ minWidth: 0 }}>
                            <p className="mb-0 fw-medium text-dark text-truncate" title={u.nombre}>
                              {u.nombre}{esYo && <span className="text-secondary fw-normal"> (vos)</span>}
                            </p>
                            <p className="mb-0 text-secondary small text-truncate" title={u.email}>{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3">
                        <span className={`k-tag ${u.rol === 'admin' ? 'k-tag-accent' : 'k-tag-neutral'}`}>
                          {u.rol === 'admin' ? 'Admin' : 'Usuario'}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="d-inline-flex align-items-center gap-2 small">
                          <span className={`k-dot ${u.estado === 'activo' ? 'k-dot-ok' : 'k-dot-muted'}`} aria-hidden="true" />
                          {u.estado === 'activo' ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="py-3 small d-none d-lg-table-cell">
                        {/* Desde acá se va a Moderación filtrada por este usuario (?usuarioId=). */}
                        {u.cantidadContenidos > 0
                          ? <Link to={`/moderacion?usuarioId=${u.id}`}>{u.cantidadContenidos} · ver</Link>
                          : <span className="text-secondary">0</span>}
                      </td>
                      <td className="py-3 text-secondary small text-nowrap d-none d-xl-table-cell">
                        {u.ultimoAcceso ? formatearFechaHora(u.ultimoAcceso) : 'Nunca'}
                      </td>
                      <td className="pe-3 py-3 text-end text-nowrap">
                        <button className="btn btn-sm btn-light px-2" onClick={() => setFormulario(u)}
                          title={`Editar a ${u.nombre}`} aria-label={`Editar a ${u.nombre}`}>
                          <i className="bi bi-pencil" />
                        </button>
                        {/* La propia cuenta no se puede borrar: ni siquiera se ofrece el botón (y el
                            backend igual lo rechaza con 400). */}
                        {!esYo && (
                          <button className="btn btn-sm btn-light px-2" onClick={() => eliminar(u)}
                            title={`Eliminar a ${u.nombre}`} aria-label={`Eliminar a ${u.nombre}`}>
                            <i className="bi bi-trash text-danger" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filtrados.length === 0 && (
                  <tr><td colSpan={6} className="text-center text-secondary py-5">Ningún usuario coincide con los filtros.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

// Formulario de alta y edición de cuentas. usuario = null es un alta; esYo bloquea rol y estado
// cuando el admin se edita a sí mismo (el backend igual rechaza ese cambio con 400).
function FormularioUsuario({ usuario, esYo, guardando, alGuardar, alCancelar }) {
  const [datos, setDatos] = useState({
    nombre: usuario?.nombre ?? '',
    email: usuario?.email ?? '',
    rol: usuario?.rol ?? 'usuario',
    estado: usuario?.estado ?? 'activo',
    contrasena: '',
  });
  const [error, setError] = useState('');

  function cambiar(e) {
    setDatos((anterior) => ({ ...anterior, [e.target.name]: e.target.value }));
  }

  function enviar(e) {
    e.preventDefault();
    setError('');
    if (!datos.nombre.trim() || !datos.email.trim()) return setError('Nombre y email son obligatorios.');
    // En el alta la contraseña es obligatoria; en la edición, vacía significa "no cambiarla".
    if ((!usuario || datos.contrasena) && (datos.contrasena.length < 6 || datos.contrasena.length > 72)) {
      return setError('La contraseña debe tener entre 6 y 72 caracteres.');
    }
    // Se arma solo lo que hay que mandar: el estado existe solo al editar (las cuentas nuevas
    // nacen activas) y la contraseña solo si se escribió una.
    const valores = { nombre: datos.nombre.trim(), email: datos.email.trim(), rol: datos.rol };
    if (usuario) valores.estado = datos.estado;
    if (datos.contrasena) valores.contrasena = datos.contrasena;
    return alGuardar(valores);
  }

  return (
    <section className="card p-4 mb-4" aria-labelledby="titulo-form-usuario">
      <h2 className="h6 mb-3" id="titulo-form-usuario">{usuario ? `Editar a ${usuario.nombre}` : 'Nuevo usuario'}</h2>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <form onSubmit={enviar} noValidate>
        <div className="row g-3 mb-3">
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="usu-nombre">Nombre</label>
            <input id="usu-nombre" name="nombre" className="form-control" value={datos.nombre} onChange={cambiar}
              maxLength={100} autoComplete="off" autoFocus />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="usu-email">Email</label>
            <input id="usu-email" name="email" type="email" className="form-control" value={datos.email} onChange={cambiar}
              maxLength={150} autoCapitalize="none" autoComplete="off" />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label" htmlFor="usu-contrasena">
              {usuario ? <>Contraseña nueva <span className="text-secondary fw-normal">(vacía = no cambiar)</span></> : 'Contraseña inicial'}
            </label>
            {/* autoComplete="new-password": evita que el navegador complete la contraseña del admin
                logueado en la cuenta de otro usuario. */}
            <input id="usu-contrasena" name="contrasena" type="password" className="form-control" value={datos.contrasena}
              onChange={cambiar} placeholder="Mínimo 6 caracteres" autoComplete="new-password" />
          </div>
          <div className="col-6 col-md-4">
            <label className="form-label" htmlFor="usu-rol">Rol</label>
            <select id="usu-rol" name="rol" className="form-select" value={datos.rol} onChange={cambiar} disabled={esYo}>
              <option value="usuario">Usuario</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
          {usuario && (
            <div className="col-6 col-md-4">
              <label className="form-label" htmlFor="usu-estado">Estado</label>
              <select id="usu-estado" name="estado" className="form-select" value={datos.estado} onChange={cambiar} disabled={esYo}>
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo (no puede entrar)</option>
              </select>
            </div>
          )}
          {esYo && (
            <p className="col-12 text-secondary small mb-0">
              Es tu propia cuenta: no podés quitarte el rol de administrador ni desactivarte.
            </p>
          )}
        </div>
        <div className="d-flex gap-2">
          <button type="submit" className="btn btn-dark" disabled={guardando}>
            {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {usuario ? 'Guardar cambios' : 'Crear usuario'}
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={alCancelar}>Cancelar</button>
        </div>
      </form>
    </section>
  );
}
