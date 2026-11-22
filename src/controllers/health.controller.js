import { prisma } from '../config/prisma.js';

export async function health(req, res) {
  await prisma.$queryRaw`SELECT 1`;
  res.status(200).json({
    data: {
      status: 'ok',
      database: 'up',
      timestamp: new Date().toISOString(),
    },
  });
}
