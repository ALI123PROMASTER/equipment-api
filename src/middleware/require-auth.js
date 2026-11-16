import { prisma } from '../config/prisma.js';
import { HttpError } from '../lib/http-error.js';
import { verifyAccessToken } from '../lib/jwt.js';
import { publicUserSelect } from '../utils/constants.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.get('authorization');

    if (!header || !header.startsWith('Bearer ')) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Требуется заголовок Authorization: Bearer <token>');
    }

    const token = header.slice(7).trim();

    if (!token) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Токен не передан');
    }

    let payload;
    try {
      payload = await verifyAccessToken(token);
    } catch {
      throw new HttpError(401, 'INVALID_TOKEN', 'Неверный или истёкший токен');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: publicUserSelect,
    });

    if (!user) {
      throw new HttpError(401, 'INVALID_TOKEN', 'Пользователь из токена не найден');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
