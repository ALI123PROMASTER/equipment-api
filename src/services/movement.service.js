import { prisma } from '../config/prisma.js';
import { HttpError } from '../lib/http-error.js';
import { parseInclude } from '../utils/include.js';
import { paginationMeta } from '../utils/pagination.js';
import { publicUserSelect } from '../utils/constants.js';

const allowedIncludes = ['equipment', 'fromLocation', 'toLocation', 'movedBy'];

const fullInclude = {
  equipment: true,
  fromLocation: true,
  toLocation: true,
  movedBy: { select: publicUserSelect },
};

function buildInclude(items) {
  const include = {};

  if (items.includes('equipment')) {
    include.equipment = true;
  }
  if (items.includes('fromLocation')) {
    include.fromLocation = true;
  }
  if (items.includes('toLocation')) {
    include.toLocation = true;
  }
  if (items.includes('movedBy')) {
    include.movedBy = { select: publicUserSelect };
  }

  return include;
}

function buildWhere(query) {
  const where = {};

  if (query.equipmentId) {
    where.equipmentId = query.equipmentId;
  }
  if (query.movedById) {
    where.movedById = query.movedById;
  }
  if (query.fromLocationId) {
    where.fromLocationId = query.fromLocationId;
  }
  if (query.toLocationId) {
    where.toLocationId = query.toLocationId;
  }
  if (query.dateFrom || query.dateTo) {
    where.movedAt = {};
    if (query.dateFrom) {
      where.movedAt.gte = query.dateFrom;
    }
    if (query.dateTo) {
      where.movedAt.lte = query.dateTo;
    }
  }

  return where;
}

export async function listMovements(query) {
  const include = parseInclude(query.include, allowedIncludes);
  const where = buildWhere(query);
  const skip = (query.page - 1) * query.limit;

  const [data, total] = await prisma.$transaction([
    prisma.movement.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { movedAt: 'desc' },
      include: buildInclude(include),
    }),
    prisma.movement.count({ where }),
  ]);

  return {
    data,
    meta: paginationMeta(total, query.page, query.limit),
  };
}

export async function getMovement(id) {
  const movement = await prisma.movement.findUnique({
    where: { id },
    include: fullInclude,
  });

  if (!movement) {
    throw new HttpError(404, 'MOVEMENT_NOT_FOUND', 'Перемещение не найдено');
  }

  return movement;
}

export async function createMovement(input, movedById) {
  // Запись в журнал и смена текущей локации должны примениться вместе.
  return prisma.$transaction(async (tx) => {
    const equipment = await tx.equipment.findUnique({
      where: { id: input.equipmentId },
      select: { id: true, status: true, locationId: true },
    });

    if (!equipment) {
      throw new HttpError(404, 'EQUIPMENT_NOT_FOUND', 'Оборудование не найдено');
    }

    const toLocation = await tx.location.findUnique({
      where: { id: input.toLocationId },
      select: { id: true },
    });

    if (!toLocation) {
      throw new HttpError(404, 'LOCATION_NOT_FOUND', 'Локация назначения не найдена');
    }

    if (input.fromLocationId) {
      if (equipment.locationId !== input.fromLocationId) {
        throw new HttpError(
          409,
          'LOCATION_MISMATCH',
          'Текущая локация оборудования не совпадает с fromLocationId',
        );
      }

      const fromLocation = await tx.location.findUnique({
        where: { id: input.fromLocationId },
        select: { id: true },
      });

      if (!fromLocation) {
        throw new HttpError(404, 'LOCATION_NOT_FOUND', 'Локация отправления не найдена');
      }
    }

    const movement = await tx.movement.create({
      data: {
        equipmentId: input.equipmentId,
        fromLocationId: input.fromLocationId ?? equipment.locationId,
        toLocationId: input.toLocationId,
        movedById,
        movedAt: input.movedAt ?? new Date(),
        note: input.note ?? null,
      },
      include: fullInclude,
    });

    await tx.equipment.update({
      where: { id: input.equipmentId },
      data: {
        locationId: input.toLocationId,
        ...(equipment.status === 'IN_STOCK' ? { status: 'IN_USE' } : {}),
      },
    });

    return movement;
  });
}
