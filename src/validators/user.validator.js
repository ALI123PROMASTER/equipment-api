import { z } from 'zod';
import { paginationSchema } from './common.validator.js';

export const userListQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
});
