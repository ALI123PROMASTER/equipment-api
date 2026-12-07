import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/lib/password.js';
import { signAccessToken } from '../src/lib/jwt.js';
import { publicUserSelect } from '../src/utils/constants.js';

const adminEmail = 'admin@test.local';
const userEmail = 'user@test.local';
const password = 'Password123!';

let passwordHash;
let admin;
let user;
let adminToken;
let userToken;

function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}

async function resetDb() {
  await prisma.movement.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.location.deleteMany();
  await prisma.user.deleteMany();
}

async function createUsers() {
  admin = await prisma.user.create({
    data: {
      email: adminEmail,
      fullName: 'Admin Test',
      passwordHash,
      role: 'ADMIN',
    },
    select: publicUserSelect,
  });

  user = await prisma.user.create({
    data: {
      email: userEmail,
      fullName: 'User Test',
      passwordHash,
      role: 'USER',
    },
    select: publicUserSelect,
  });

  adminToken = await signAccessToken(admin);
  userToken = await signAccessToken(user);
}

async function createLocation(name) {
  const response = await request(app)
    .post('/api/locations')
    .set(bearer(adminToken))
    .send({ name, building: 'Корпус A', room: '101' })
    .expect(201);

  return response.body.data;
}

async function createEquipment(locationId, overrides = {}) {
  const response = await request(app)
    .post('/api/equipment')
    .set(bearer(adminToken))
    .send({
      inventoryNumber: 'INV-TEST-001',
      name: 'Тестовый ноутбук',
      type: 'LAPTOP',
      status: 'IN_STOCK',
      price: '1000.00',
      locationId,
      ...overrides,
    })
    .expect(201);

  return response.body.data;
}

before(async () => {
  passwordHash = await hashPassword(password);
});

beforeEach(async () => {
  await resetDb();
  await createUsers();
});

after(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('API', { concurrency: false }, () => {
  it('возвращает health', async () => {
    const response = await request(app).get('/api/health').expect(200);
    assert.equal(response.body.data.status, 'ok');
    assert.equal(response.body.data.database, 'up');
  });

  it('регистрирует пользователя только с ролью USER', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'new@test.local',
        fullName: 'New User',
        password,
        role: 'ADMIN',
      })
      .expect(201);

    assert.equal(response.body.data.user.role, 'USER');
    assert.equal(response.body.data.user.passwordHash, undefined);
    assert.ok(response.body.data.accessToken);

    const created = await prisma.user.findUnique({ where: { email: 'new@test.local' } });
    assert.equal(created.role, 'USER');
  });

  it('возвращает 409 при повторной регистрации', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: adminEmail, fullName: 'Admin', password })
      .expect(409);

    assert.equal(response.body.error.code, 'EMAIL_ALREADY_EXISTS');
  });

  it('возвращает 400 при неверной регистрации', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'bad', fullName: 'A', password: 'short' })
      .expect(400);

    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(response.body.error.details.issues));
  });

  it('выполняет login и не отдаёт passwordHash', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password })
      .expect(200);

    assert.ok(response.body.data.accessToken);
    assert.equal(response.body.data.user.passwordHash, undefined);

    await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: 'wrong-password' })
      .expect(401);
  });

  it('защищает /auth/me', async () => {
    await request(app).get('/api/auth/me').expect(401);

    const response = await request(app).get('/api/auth/me').set(bearer(adminToken)).expect(200);

    assert.equal(response.body.data.email, adminEmail);
  });

  it('ограничивает список пользователей ролью ADMIN', async () => {
    await request(app).get('/api/users').set(bearer(userToken)).expect(403);

    const response = await request(app).get('/api/users').set(bearer(adminToken)).expect(200);

    assert.equal(response.body.meta.total, 2);
    assert.equal(response.body.data[0].passwordHash, undefined);
  });

  it('разрешает создавать локации только администратору', async () => {
    await request(app)
      .post('/api/locations')
      .set(bearer(userToken))
      .send({ name: 'Запрещённая локация' })
      .expect(403);

    const location = await createLocation('Склад 1');
    assert.equal(location.name, 'Склад 1');

    const response = await request(app)
      .post('/api/locations')
      .set(bearer(adminToken))
      .send({ name: 'Склад 1' })
      .expect(409);

    assert.equal(response.body.error.code, 'UNIQUE_CONSTRAINT');
  });

  it('выполняет CRUD оборудования', async () => {
    const location = await createLocation('Кабинет 1');
    const equipment = await createEquipment(location.id);

    await request(app)
      .post('/api/equipment')
      .set(bearer(userToken))
      .send({ inventoryNumber: 'INV-USER', name: 'Чужое оборудование' })
      .expect(403);

    const list = await request(app)
      .get('/api/equipment?search=Тестовый&include=location')
      .set(bearer(userToken))
      .expect(200);

    assert.equal(list.body.meta.total, 1);
    assert.equal(list.body.data[0].location.name, 'Кабинет 1');

    const card = await request(app)
      .get(`/api/equipment/${equipment.id}`)
      .set(bearer(userToken))
      .expect(200);

    assert.ok(Array.isArray(card.body.data.movements));

    const updated = await request(app)
      .patch(`/api/equipment/${equipment.id}`)
      .set(bearer(adminToken))
      .send({ status: 'UNDER_REPAIR', price: '1500.50' })
      .expect(200);

    assert.equal(updated.body.data.status, 'UNDER_REPAIR');

    await request(app).delete(`/api/equipment/${equipment.id}`).set(bearer(adminToken)).expect(200);

    await request(app).get(`/api/equipment/${equipment.id}`).set(bearer(userToken)).expect(404);
  });

  it('создаёт перемещение в транзакции и обновляет оборудование', async () => {
    const from = await createLocation('Склад');
    const to = await createLocation('Офис');
    const equipment = await createEquipment(from.id);

    const response = await request(app)
      .post('/api/movements')
      .set(bearer(userToken))
      .send({
        equipmentId: equipment.id,
        toLocationId: to.id,
        movedById: admin.id,
        note: 'Выдан сотруднику',
      })
      .expect(201);

    assert.equal(response.body.data.movedById, user.id);
    assert.equal(response.body.data.movedBy.id, user.id);
    assert.equal(response.body.data.fromLocationId, from.id);
    assert.equal(response.body.data.toLocationId, to.id);

    const updated = await request(app)
      .get(`/api/equipment/${equipment.id}`)
      .set(bearer(userToken))
      .expect(200);

    assert.equal(updated.body.data.locationId, to.id);
    assert.equal(updated.body.data.status, 'IN_USE');

    const list = await request(app)
      .get(
        `/api/movements?equipmentId=${equipment.id}&include=equipment,fromLocation,toLocation,movedBy`,
      )
      .set(bearer(userToken))
      .expect(200);

    assert.equal(list.body.meta.total, 1);
    assert.equal(list.body.data[0].movedBy.email, userEmail);
    assert.equal(list.body.data[0].toLocation.name, 'Офис');

    await request(app)
      .post('/api/movements')
      .set(bearer(userToken))
      .send({
        equipmentId: equipment.id,
        toLocationId: from.id,
        fromLocationId: from.id,
      })
      .expect(409);

    await request(app)
      .patch(`/api/movements/${response.body.data.id}`)
      .set(bearer(adminToken))
      .send({ note: 'Нельзя' })
      .expect(404);

    await request(app)
      .delete(`/api/movements/${response.body.data.id}`)
      .set(bearer(adminToken))
      .expect(404);
  });

  it('удаляет историю перемещений вместе с оборудованием', async () => {
    const from = await createLocation('Склад');
    const to = await createLocation('Офис');
    const equipment = await createEquipment(from.id);

    const movement = await request(app)
      .post('/api/movements')
      .set(bearer(userToken))
      .send({ equipmentId: equipment.id, toLocationId: to.id })
      .expect(201);

    await request(app).delete(`/api/equipment/${equipment.id}`).set(bearer(adminToken)).expect(200);

    await request(app)
      .get(`/api/movements/${movement.body.data.id}`)
      .set(bearer(userToken))
      .expect(404);
  });

  it('не удаляет локацию, которая используется в перемещениях', async () => {
    const from = await createLocation('Склад');
    const to = await createLocation('Офис');
    const equipment = await createEquipment(from.id);

    await request(app)
      .post('/api/movements')
      .set(bearer(userToken))
      .send({ equipmentId: equipment.id, toLocationId: to.id })
      .expect(201);

    await request(app).delete(`/api/locations/${from.id}`).set(bearer(adminToken)).expect(409);

    await request(app).delete(`/api/locations/${to.id}`).set(bearer(adminToken)).expect(409);

    const free = await createLocation('Свободная');
    await request(app).delete(`/api/locations/${free.id}`).set(bearer(adminToken)).expect(200);
  });

  it('возвращает 400 и 404 для некорректных запросов', async () => {
    await request(app).get('/api/equipment/not-a-uuid').set(bearer(userToken)).expect(400);

    await request(app)
      .get('/api/equipment/00000000-0000-4000-8000-000000000000')
      .set(bearer(userToken))
      .expect(404);

    const response = await request(app)
      .get('/api/equipment?include=bad')
      .set(bearer(userToken))
      .expect(400);

    assert.equal(response.body.error.code, 'INVALID_INCLUDE');
  });

  it('возвращает 409 при дубликате inventoryNumber', async () => {
    const location = await createLocation('Кабинет');
    const equipment = await createEquipment(location.id);

    const response = await request(app)
      .post('/api/equipment')
      .set(bearer(adminToken))
      .send({ inventoryNumber: equipment.inventoryNumber, name: 'Дубль' })
      .expect(409);

    assert.equal(response.body.error.code, 'UNIQUE_CONSTRAINT');
  });

  it('возвращает 400 при неверном теле оборудования', async () => {
    const response = await request(app)
      .post('/api/equipment')
      .set(bearer(adminToken))
      .send({ name: '' })
      .expect(400);

    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  });

  it('обновляет локацию и запрещает это пользователю', async () => {
    const location = await createLocation('Старое имя');

    await request(app)
      .patch(`/api/locations/${location.id}`)
      .set(bearer(userToken))
      .send({ name: 'Новое имя' })
      .expect(403);

    const response = await request(app)
      .patch(`/api/locations/${location.id}`)
      .set(bearer(adminToken))
      .send({ name: 'Новое имя', room: '305' })
      .expect(200);

    assert.equal(response.body.data.name, 'Новое имя');
    assert.equal(response.body.data.room, '305');
  });

  it('возвращает локацию с оборудованием через include', async () => {
    const location = await createLocation('Склад');
    await createEquipment(location.id);

    const card = await request(app)
      .get(`/api/locations/${location.id}`)
      .set(bearer(userToken))
      .expect(200);

    assert.equal(card.body.data.equipment.length, 1);
    assert.equal(card.body.data.equipment[0].inventoryNumber, 'INV-TEST-001');

    const list = await request(app)
      .get('/api/locations?include=equipment')
      .set(bearer(userToken))
      .expect(200);

    assert.ok(Array.isArray(list.body.data[0].equipment));
  });

  it('защищает перемещения токеном', async () => {
    await request(app).get('/api/movements').expect(401);
    await request(app)
      .post('/api/movements')
      .send({ equipmentId: admin.id, toLocationId: user.id })
      .expect(401);
  });

  it('возвращает 404 при перемещении в несуществующую локацию', async () => {
    const location = await createLocation('Склад');
    const equipment = await createEquipment(location.id);

    const response = await request(app)
      .post('/api/movements')
      .set(bearer(userToken))
      .send({
        equipmentId: equipment.id,
        toLocationId: '00000000-0000-4000-8000-000000000000',
      })
      .expect(404);

    assert.equal(response.body.error.code, 'LOCATION_NOT_FOUND');
  });

  it('разрешает администратору создавать перемещение', async () => {
    const from = await createLocation('Склад');
    const to = await createLocation('Офис');
    const equipment = await createEquipment(from.id);

    const response = await request(app)
      .post('/api/movements')
      .set(bearer(adminToken))
      .send({ equipmentId: equipment.id, toLocationId: to.id })
      .expect(201);

    assert.equal(response.body.data.movedById, admin.id);
  });
});
