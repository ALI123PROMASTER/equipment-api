import { Router } from 'express';
import * as locationController from '../controllers/location.controller.js';
import { requireAuth } from '../middleware/require-auth.js';
import { requireRole } from '../middleware/require-role.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  createLocationSchema,
  locationListQuerySchema,
  updateLocationSchema,
} from '../validators/location.validator.js';

export const locationsRouter = Router();

locationsRouter.use(requireAuth);

locationsRouter.get('/', validate({ query: locationListQuerySchema }), locationController.list);
locationsRouter.get('/:id', validate({ params: idParamsSchema }), locationController.getById);
locationsRouter.post(
  '/',
  requireRole('ADMIN'),
  validate({ body: createLocationSchema }),
  locationController.create,
);
locationsRouter.patch(
  '/:id',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema, body: updateLocationSchema }),
  locationController.update,
);
locationsRouter.delete(
  '/:id',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema }),
  locationController.remove,
);
