import { z } from 'zod';
import { nullableText, optionalDate, optionalUuid, paginationSchema } from './common.validator.js';

export const createMovementSchema = z.object({
  equipmentId: z.uuid(),
  toLocationId: z.uuid(),
  fromLocationId: optionalUuid(),
  movedAt: optionalDate(),
  note: nullableText(500),
});

export const movementListQuerySchema = paginationSchema
  .extend({
    equipmentId: z.uuid().optional(),
    movedById: z.uuid().optional(),
    fromLocationId: z.uuid().optional(),
    toLocationId: z.uuid().optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
    include: z.string().optional(),
  })
  .refine((data) => !data.dateFrom || !data.dateTo || data.dateFrom <= data.dateTo, {
    message: 'dateFrom не может быть больше dateTo',
    path: ['dateTo'],
  });
