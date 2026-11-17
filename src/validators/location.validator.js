import { z } from 'zod';
import { nullableText, paginationSchema } from './common.validator.js';

const locationFields = {
  name: z.string().trim().min(1).max(100),
  description: nullableText(500),
  building: nullableText(100),
  room: nullableText(50),
};

export const createLocationSchema = z.object(locationFields);

export const updateLocationSchema = z
  .object({
    name: locationFields.name.optional(),
    description: locationFields.description,
    building: locationFields.building,
    room: locationFields.room,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Нужно передать хотя бы одно поле',
  });

export const locationListQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  include: z.string().optional(),
});
