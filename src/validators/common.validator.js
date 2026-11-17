import { z } from 'zod';

export const idParamsSchema = z.object({
  id: z.uuid(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export function nullableText(max) {
  return z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );
}

export function optionalUuid() {
  return z.preprocess((value) => (value === '' ? null : value), z.uuid().nullable().optional());
}

export function optionalDate() {
  return z.preprocess(
    (value) => (value === '' ? null : value),
    z.coerce.date().nullable().optional(),
  );
}
