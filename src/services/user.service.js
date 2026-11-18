import { prisma } from '../config/prisma.js';
import { paginationMeta } from '../utils/pagination.js';
import { publicUserSelect } from '../utils/constants.js';

function buildWhere(search) {
  if (!search) {
    return {};
  }

  return {
    OR: [
      { email: { contains: search, mode: 'insensitive' } },
      { fullName: { contains: search, mode: 'insensitive' } },
    ],
  };
}

export async function listUsers(query) {
  const where = buildWhere(query.search);
  const skip = (query.page - 1) * query.limit;

  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      select: publicUserSelect,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    data,
    meta: paginationMeta(total, query.page, query.limit),
  };
}
