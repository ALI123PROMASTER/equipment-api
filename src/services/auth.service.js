import { prisma } from '../config/prisma.js';
import { HttpError } from '../lib/http-error.js';
import { signAccessToken } from '../lib/jwt.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { publicUserSelect } from '../utils/constants.js';

export async function register({ email, fullName, password }) {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new HttpError(409, 'EMAIL_ALREADY_EXISTS', 'Пользователь с таким email уже существует');
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      email,
      fullName,
      passwordHash,
      role: 'USER',
    },
    select: publicUserSelect,
  });

  const accessToken = await signAccessToken(user);
  return { accessToken, user };
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль');
  }

  const valid = await verifyPassword(user.passwordHash, password);

  if (!valid) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль');
  }

  const publicUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  const accessToken = await signAccessToken(publicUser);
  return { accessToken, user: publicUser };
}

export async function getMe(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    throw new HttpError(404, 'USER_NOT_FOUND', 'Пользователь не найден');
  }

  return user;
}
