import { Router } from 'express';
import { login, perfil } from '../controllers/auth.controller.js';
import { verificarToken } from '../middlewares/auth.middleware.js';
import { validar } from '../middlewares/validar.middleware.js';
import { loginSchema } from '../validators/auth.validator.js';

const router = Router();

router.post('/login', validar(loginSchema), login);
router.get('/perfil', verificarToken, perfil);

export default router;
