import { prisma } from '../config/prisma.js';
import { HttpError } from '../lib/http-error.js';
import { parseInclude } from '../utils/include.js';
import { paginationMeta } from '../utils/pagination.js';
import { publicUserSelect } from '../utils/constants.js';

const allowedIncludes = ['location', 'movements'];

const movementInclude = {
  fromLocation: true,
  toLocation: true,
  movedBy: { select: publicUserSelect },
};

function buildInclude(items) {
  const include = {};

  if (items.includes('location')) {
    include.location = true;
  }

  if (items.includes('movements')) {
    include.movements = {
      orderBy: { movedAt: 'desc' },
      take: 10,
      include: movementInclude,
    };
  }

  return include;
}

function buildWhere(query) {
  const where = {};

  if (query.status) {
    where.status = query.status;
  }
  if (query.type) {
    where.type = query.type;
  }
  if (query.locationId) {
    where.locationId = query.locationId;
  }
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { inventoryNumber: { contains: query.search, mode: 'insensitive' } },
      { serialNumber: { contains: query.search, mode: 'insensitive' } },
      { model: { contains: query.search, mode: 'insensitive' } },
      { manufacturer: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  return where;
}

async function ensureLocation(locationId) {
  if (!locationId) {
    return;
  }

  const location = await prisma.location.findUnique({
    where: { id: locationId },
    select: { id: true },
  });

  if (!location) {
    throw new HttpError(404, 'LOCATION_NOT_FOUND', 'Локация не найдена');
  }
}

export async function listEquipment(query) {
  const include = parseInclude(query.include, allowedIncludes);
  const where = buildWhere(query);
  const skip = (query.page - 1) * query.limit;

  const [data, total] = await prisma.$transaction([
    prisma.equipment.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { [query.sort]: query.order },
      include: buildInclude(include),
    }),
    prisma.equipment.count({ where }),
  ]);

  return {
    data,
    meta: paginationMeta(total, query.page, query.limit),
  };
}

export async function getEquipment(id) {
  const equipment = await prisma.equipment.findUnique({
    where: { id },
    include: {
      location: true,
      movements: {
        orderBy: { movedAt: 'desc' },
        include: movementInclude,
      },
    },
  });

  if (!equipment) {
    throw new HttpError(404, 'EQUIPMENT_NOT_FOUND', 'Оборудование не найдено');
  }

  return equipment;
}

export async function createEquipment(input) {
  await ensureLocation(input.locationId);

  return prisma.equipment.create({ data: input });
}

export async function updateEquipment(id, input) {
  const existing = await prisma.equipment.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new HttpError(404, 'EQUIPMENT_NOT_FOUND', 'Оборудование не найдено');
  }

  if (input.locationId !== undefined && input.locationId !== null) {
    await ensureLocation(input.locationId);
  }

  return prisma.equipment.update({
    where: { id },
    data: input,
  });
}

export async function deleteEquipment(id) {
  const existing = await prisma.equipment.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new HttpError(404, 'EQUIPMENT_NOT_FOUND', 'Оборудование не найдено');
  }

  await prisma.equipment.delete({ where: { id } });
  return { id, deleted: true };
}
