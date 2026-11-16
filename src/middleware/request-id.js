import { randomUUID } from 'node:crypto';

export function requestId(req, res, next) {
  const header = req.get('x-request-id');
  req.id = header && header.trim() ? header.trim() : randomUUID();
  res.setHeader('x-request-id', req.id);
  next();
}
