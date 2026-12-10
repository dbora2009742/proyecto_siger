import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

export const verificarToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ ok: false, mensaje: 'Token no proporcionado' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ ok: false, mensaje: 'Token inválido o expirado' });
  }

  try {
    // El token guarda el ID como "id"; la BD lo llama "id_usuario"
    const idUsuario = decoded.id_usuario ?? decoded.id;

    const result = await pool.query(
      `SELECT id_usuario, correo, rol, activo FROM usuario WHERE id_usuario = $1`,
      [idUsuario]
    );

    const usuario = result.rows[0];
    if (!usuario || !usuario.activo) {
      return res.status(401).json({
        ok: false,
        mensaje: 'La cuenta no existe o está desactivada',
      });
    }

    // Datos reales de la BD. "id" se conserva por compatibilidad con otros módulos.
    req.usuario = {
      ...decoded,
      id: usuario.id_usuario,
      id_usuario: usuario.id_usuario,
      correo: usuario.correo,
      rol: usuario.rol,
    };
    next();
  } catch (error) {
    console.error('Error en verificarToken:', error);
    return res.status(500).json({ ok: false, mensaje: 'Error al validar la sesión' });
  }
};

export const autorizar = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.usuario.rol)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permisos para realizar esta acción'
      });
    }
    next();
  };
};

// Alias para uso en rutas nuevas
export const verificarRol = (roles) => autorizar(...roles);
