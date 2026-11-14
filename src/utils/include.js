import { HttpError } from '../lib/http-error.js';

export function parseInclude(value, allowed) {
  if (!value) {
    return [];
  }

  const items = [
    ...new Set(
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
  const invalid = items.filter((item) => !allowed.includes(item));

  if (invalid.length > 0) {
    throw new HttpError(
      400,
      'INVALID_INCLUDE',
      `Недопустимые значения include: ${invalid.join(', ')}`,
      { allowed },
    );
  }

  return items;
}
