import { prisma } from '../config/prisma.js';
import { HttpError } from '../lib/http-error.js';
import { parseInclude } from '../utils/include.js';
import { paginationMeta } from '../utils/pagination.js';

const allowedIncludes = ['equipment'];

const countSelect = {
  _count: {
    select: {
      equipment: true,
      movementsFrom: true,
      movementsTo: true,
    },
  },
};

const equipmentSelect = {
  id: true,
  inventoryNumber: true,
  name: true,
  type: true,
  status: true,
};

function buildInclude(items) {
  const include = { ...countSelect };

  if (items.includes('equipment')) {
    include.equipment = { select: equipmentSelect };
  }

  return include;
}

function buildWhere(search) {
  if (!search) {
    return {};
  }

  return {
    OR: [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { building: { contains: search, mode: 'insensitive' } },
      { room: { contains: search, mode: 'insensitive' } },
    ],
  };
}

export async function listLocations(query) {
  const include = parseInclude(query.include, allowedIncludes);
  const where = buildWhere(query.search);
  const skip = (query.page - 1) * query.limit;

  const [data, total] = await prisma.$transaction([
    prisma.location.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      include: buildInclude(include),
    }),
    prisma.location.count({ where }),
  ]);

  return {
    data,
    meta: paginationMeta(total, query.page, query.limit),
  };
}

export async function getLocation(id) {
  const location = await prisma.location.findUnique({
    where: { id },
    include: {
      ...countSelect,
      equipment: { select: equipmentSelect },
    },
  });

  if (!location) {
    throw new HttpError(404, 'LOCATION_NOT_FOUND', 'Локация не найдена');
  }

  return location;
}

export async function createLocation(input) {
  return prisma.location.create({ data: input });
}

export async function updateLocation(id, input) {
  const existing = await prisma.location.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new HttpError(404, 'LOCATION_NOT_FOUND', 'Локация не найдена');
  }

  return prisma.location.update({
    where: { id },
    data: input,
  });
}

export async function deleteLocation(id) {
  const location = await prisma.location.findUnique({
    where: { id },
    select: {
      id: true,
      _count: {
        select: {
          movementsFrom: true,
          movementsTo: true,
        },
      },
    },
  });

  if (!location) {
    throw new HttpError(404, 'LOCATION_NOT_FOUND', 'Локация не найдена');
  }

  if (location._count.movementsFrom > 0 || location._count.movementsTo > 0) {
    throw new HttpError(
      409,
      'LOCATION_IN_USE',
      'Локацию нельзя удалить: она используется в истории перемещений',
    );
  }

  await prisma.location.delete({ where: { id } });
  return { id, deleted: true };
}
