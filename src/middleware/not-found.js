import { HttpError } from '../lib/http-error.js';

export function notFound(req, res, next) {
  next(new HttpError(404, 'NOT_FOUND', `Маршрут ${req.method} ${req.originalUrl} не найден`));
}
