import { Router } from 'express';
import * as equipmentController from '../controllers/equipment.controller.js';
import { requireAuth } from '../middleware/require-auth.js';
import { requireRole } from '../middleware/require-role.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  createEquipmentSchema,
  equipmentListQuerySchema,
  updateEquipmentSchema,
} from '../validators/equipment.validator.js';

export const equipmentRouter = Router();

equipmentRouter.use(requireAuth);

equipmentRouter.get('/', validate({ query: equipmentListQuerySchema }), equipmentController.list);
equipmentRouter.get('/:id', validate({ params: idParamsSchema }), equipmentController.getById);
equipmentRouter.post(
  '/',
  requireRole('ADMIN'),
  validate({ body: createEquipmentSchema }),
  equipmentController.create,
);
equipmentRouter.patch(
  '/:id',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema, body: updateEquipmentSchema }),
  equipmentController.update,
);
equipmentRouter.delete(
  '/:id',
  requireRole('ADMIN'),
  validate({ params: idParamsSchema }),
  equipmentController.remove,
);
