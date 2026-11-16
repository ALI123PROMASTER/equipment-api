import { HttpError } from '../lib/http-error.js';

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Требуется авторизация'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new HttpError(403, 'FORBIDDEN', 'Недостаточно прав'));
      return;
    }

    next();
  };
}
