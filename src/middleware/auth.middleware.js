// Revisa el token JWT que llega en "Authorization: Bearer <token>".
import jwt from 'jsonwebtoken';
import { buscarAcceso } from '../repository/usuario.repository.js';

// Además de validar la firma y el vencimiento del token, se consulta la base:
// si el administrador desactivó la cuenta o le cambió el rol, se aplica de inmediato,
// sin esperar a que el token venza.
export async function verificarToken(req, res, next) {
  const [tipo, token] = String(req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Debes iniciar sesión.' });
  }
  let datos;
  try {
    datos = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' });
  }
  try {
    const usuario = await buscarAcceso(Number(datos.sub));
    if (!usuario) return res.status(401).json({ error: 'La cuenta ya no existe.' });
    if (!usuario.activo) return res.status(403).json({ error: 'Tu cuenta está desactivada. Contacta a la clínica.' });
    req.usuario = { id: usuario.id, rol: usuario.rol };
    next();
  } catch (error) {
    next(error);
  }
}

// Solo deja pasar a los roles indicados. Ejemplo: permitirRoles('admin')
export function permitirRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.usuario?.rol)) {
      return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
    }
    next();
  };
}
