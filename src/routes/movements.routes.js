import { Router } from 'express';
import * as movementController from '../controllers/movement.controller.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import { createMovementSchema, movementListQuerySchema } from '../validators/movement.validator.js';

export const movementsRouter = Router();

movementsRouter.use(requireAuth);

movementsRouter.get('/', validate({ query: movementListQuerySchema }), movementController.list);
movementsRouter.get('/:id', validate({ params: idParamsSchema }), movementController.getById);
movementsRouter.post('/', validate({ body: createMovementSchema }), movementController.create);
