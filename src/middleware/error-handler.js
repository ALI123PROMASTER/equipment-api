import { ZodError } from 'zod';
import { logger } from '../config/logger.js';
import { HttpError } from '../lib/http-error.js';

// P2002 — уникальность, P2003 — внешний ключ, P2025 — запись не найдена.
function prismaError(error) {
  if (error.code === 'P2002') {
    return new HttpError(409, 'UNIQUE_CONSTRAINT', 'Запись с такими данными уже существует', {
      fields: error.meta?.target ?? [],
    });
  }

  if (error.code === 'P2003') {
    return new HttpError(409, 'RELATION_CONSTRAINT', 'Операция нарушает связанные данные', {
      field: error.meta?.field_name ?? null,
    });
  }

  if (error.code === 'P2025') {
    return new HttpError(404, 'NOT_FOUND', 'Запись не найдена');
  }

  return null;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  let httpError = null;

  if (error instanceof HttpError) {
    httpError = error;
  } else if (error instanceof ZodError) {
    httpError = new HttpError(400, 'VALIDATION_ERROR', 'Некорректные данные', {
      issues: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  } else if (error?.code === 'P2002' || error?.code === 'P2003' || error?.code === 'P2025') {
    httpError = prismaError(error);
  } else if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    httpError = new HttpError(400, 'INVALID_JSON', 'Некорректный JSON в теле запроса');
  }

  const status = httpError?.status ?? 500;
  const code = httpError?.code ?? 'INTERNAL_ERROR';
  const message = httpError?.message ?? 'Внутренняя ошибка сервера';
  const details = httpError?.details ?? {};

  if (status >= 500) {
    logger.error({ err: error, requestId: req.id }, 'request failed');
  }

  res.status(status).json({
    error: { code, message, details },
    requestId: req.id,
  });
}
