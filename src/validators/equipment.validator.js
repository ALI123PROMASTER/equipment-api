import { z } from 'zod';
import { equipmentStatuses, equipmentTypes } from '../utils/constants.js';
import { nullableText, optionalDate, optionalUuid, paginationSchema } from './common.validator.js';

const price = z.preprocess(
  (value) => (value === '' ? null : value),
  z.coerce.number().nonnegative().max(9999999999.99).nullable().optional(),
);

const equipmentFields = {
  inventoryNumber: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(200),
  type: z.enum(equipmentTypes).default('OTHER'),
  status: z.enum(equipmentStatuses).default('IN_STOCK'),
  serialNumber: nullableText(100),
  model: nullableText(100),
  manufacturer: nullableText(100),
  purchaseDate: optionalDate(),
  price,
  locationId: optionalUuid(),
};

export const createEquipmentSchema = z.object(equipmentFields);

export const updateEquipmentSchema = z
  .object({
    inventoryNumber: equipmentFields.inventoryNumber.optional(),
    name: equipmentFields.name.optional(),
    type: z.enum(equipmentTypes).optional(),
    status: z.enum(equipmentStatuses).optional(),
    serialNumber: equipmentFields.serialNumber,
    model: equipmentFields.model,
    manufacturer: equipmentFields.manufacturer,
    purchaseDate: equipmentFields.purchaseDate,
    price: equipmentFields.price,
    locationId: equipmentFields.locationId,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Нужно передать хотя бы одно поле',
  });

export const equipmentListQuerySchema = paginationSchema.extend({
  status: z.enum(equipmentStatuses).optional(),
  type: z.enum(equipmentTypes).optional(),
  locationId: z.uuid().optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['createdAt', 'updatedAt', 'name', 'inventoryNumber', 'price']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  include: z.string().optional(),
});
