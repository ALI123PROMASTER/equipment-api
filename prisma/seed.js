import 'dotenv/config';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/lib/password.js';

async function main() {
  const adminPassword = await hashPassword('Admin12345!');
  const userPassword = await hashPassword('User12345!');

  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: { fullName: 'Администратор', passwordHash: adminPassword, role: 'ADMIN' },
    create: {
      email: 'admin@example.com',
      fullName: 'Администратор',
      passwordHash: adminPassword,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: { fullName: 'Пользователь', passwordHash: userPassword, role: 'USER' },
    create: {
      email: 'user@example.com',
      fullName: 'Пользователь',
      passwordHash: userPassword,
      role: 'USER',
    },
  });

  const warehouse = await prisma.location.upsert({
    where: { name: 'Главный склад' },
    update: {},
    create: {
      name: 'Главный склад',
      description: 'Основное место хранения техники',
      building: 'Корпус A',
      room: '101',
    },
  });

  const office = await prisma.location.upsert({
    where: { name: 'Офис 210' },
    update: {},
    create: {
      name: 'Офис 210',
      description: 'Рабочий кабинет',
      building: 'Корпус B',
      room: '210',
    },
  });

  const service = await prisma.location.upsert({
    where: { name: 'Сервисный центр' },
    update: {},
    create: {
      name: 'Сервисный центр',
      description: 'Ремонт и обслуживание',
      building: 'Корпус C',
      room: '005',
    },
  });

  const laptop = await prisma.equipment.upsert({
    where: { inventoryNumber: 'INV-001' },
    update: {},
    create: {
      inventoryNumber: 'INV-001',
      name: 'Ноутбук Lenovo ThinkPad T14',
      type: 'LAPTOP',
      status: 'IN_USE',
      serialNumber: 'SN-LENOVO-001',
      model: 'ThinkPad T14 Gen 5',
      manufacturer: 'Lenovo',
      purchaseDate: new Date('2026-01-15'),
      price: '145000.00',
      locationId: office.id,
    },
  });

  await prisma.equipment.upsert({
    where: { inventoryNumber: 'INV-002' },
    update: {},
    create: {
      inventoryNumber: 'INV-002',
      name: 'Монитор Dell P2425H',
      type: 'MONITOR',
      status: 'IN_STOCK',
      serialNumber: 'SN-DELL-002',
      model: 'P2425H',
      manufacturer: 'Dell',
      purchaseDate: new Date('2026-02-10'),
      price: '32000.00',
      locationId: warehouse.id,
    },
  });

  await prisma.equipment.upsert({
    where: { inventoryNumber: 'INV-003' },
    update: {},
    create: {
      inventoryNumber: 'INV-003',
      name: 'Принтер HP LaserJet Pro',
      type: 'PRINTER',
      status: 'UNDER_REPAIR',
      serialNumber: 'SN-HP-003',
      model: 'LaserJet Pro M404dn',
      manufacturer: 'HP',
      purchaseDate: new Date('2025-11-20'),
      price: '54000.00',
      locationId: service.id,
    },
  });

  await prisma.equipment.upsert({
    where: { inventoryNumber: 'INV-004' },
    update: {},
    create: {
      inventoryNumber: 'INV-004',
      name: 'Коммутатор Cisco Catalyst 1000',
      type: 'NETWORK',
      status: 'IN_STOCK',
      serialNumber: 'SN-CISCO-004',
      model: 'C1000-24T-4G-L',
      manufacturer: 'Cisco',
      purchaseDate: new Date('2026-03-05'),
      price: '98000.00',
      locationId: warehouse.id,
    },
  });

  const movementCount = await prisma.movement.count();

  if (movementCount === 0) {
    await prisma.movement.create({
      data: {
        equipmentId: laptop.id,
        fromLocationId: warehouse.id,
        toLocationId: office.id,
        movedById: admin.id,
        movedAt: new Date('2026-04-01T10:00:00.000Z'),
        note: 'Выдан сотруднику для работы',
      },
    });
  }

  console.log('Seed выполнен');
  console.log('admin@example.com / Admin12345!');
  console.log('user@example.com / User12345!');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
