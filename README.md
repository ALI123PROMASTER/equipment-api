# REST API для системы учёта оборудования

Учебный проект по ПМ4: REST API на Node.js, Express, Prisma и PostgreSQL. API хранит оборудование, локации и историю перемещений, поддерживает регистрацию, вход, JWT и роли `USER` и `ADMIN`.

Основной клиент — `curl`, Postman, Bruno или любое другое приложение. В `public/` также лежит небольшой статический веб-интерфейс, который работает с этим же API.

## Стек

| Технология       |          Версия |
| ---------------- | --------------: |
| Node.js          |         26.12.1 |
| Express          |           5.3.0 |
| Prisma           |          7.10.1 |
| PostgreSQL       |            18.7 |
| Zod              |           4.6.7 |
| jose             |          6.2.17 |
| argon2           |          0.45.2 |
| pino / pino-http | 10.4.0 / 11.0.0 |

## Запуск

Нужны Node.js 26, npm 11+ и PostgreSQL 18.7 или Docker Compose.

```bash
node --version
npm --version
npm install
```

Создайте `.env` из шаблона и замените значения:

```bash
cp .env.example .env
```

```env
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://equipment:change_me@127.0.0.1:5432/equipment?schema=public"
JWT_SECRET="change_me_to_a_long_random_string"
JWT_EXPIRES_IN="1h"
LOG_LEVEL=info
CORS_ORIGIN=*
```

`JWT_SECRET` должен быть не короче 32 символов. Файл `.env` в репозиторий не попадает.

База через Docker:

```bash
docker compose up -d
```

`compose.yaml` поднимает `postgres:18.7`, создаёт `equipment` и `equipment_test`. Пароль по умолчанию — `equipment_dev_password`.

Если PostgreSQL установлен локально:

```sql
CREATE ROLE equipment LOGIN PASSWORD 'equipment_dev_password';
ALTER ROLE equipment CREATEDB;
CREATE DATABASE equipment OWNER equipment;
CREATE DATABASE equipment_test OWNER equipment;
```

`CREATEDB` нужен Prisma для shadow database при `prisma migrate dev`.

Примените схему и загрузите тестовые данные:

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

Запуск API:

```bash
npm run dev
```

Или без watch-режима:

```bash
npm start
```

Проверка:

```bash
curl http://127.0.0.1:3000/api/health
```

```json
{
  "data": {
    "status": "ok",
    "database": "up",
    "timestamp": "2026-11-15T18:00:00.000Z"
  }
}
```

## Веб-интерфейс

После `npm start` страница доступна по адресу `http://127.0.0.1:3000/`. Можно войти, просматривать оборудование, локации, перемещения и пользователей, а администратор может создавать, изменять и удалять записи.

Сборка не нужна: это обычные HTML, CSS и JavaScript. Токен хранится в `localStorage`, поэтому интерфейс рассчитан на локальный запуск и демонстрацию.

## Тестовые пользователи

После `prisma db seed`:

| Роль  | Email               | Пароль        |
| ----- | ------------------- | ------------- |
| ADMIN | `admin@example.com` | `Admin12345!` |
| USER  | `user@example.com`  | `User12345!`  |

Пароли хранятся в виде Argon2id-хеша.

## Переменные окружения

| Переменная       | Обязательна | Назначение                                  |
| ---------------- | ----------- | ------------------------------------------- |
| `NODE_ENV`       | нет         | `development`, `test` или `production`      |
| `PORT`           | нет         | Порт API, по умолчанию `3000`               |
| `DATABASE_URL`   | да          | Строка подключения PostgreSQL               |
| `JWT_SECRET`     | да          | Секрет подписи JWT, минимум 32 символа      |
| `JWT_EXPIRES_IN` | нет         | Время жизни access token, по умолчанию `1h` |
| `LOG_LEVEL`      | нет         | Уровень pino                                |
| `CORS_ORIGIN`    | нет         | `*` или список origin через запятую         |

## Роли

| Действие                                   | Guest | USER | ADMIN |
| ------------------------------------------ | ----- | ---- | ----- |
| Регистрация и login                        | да    | —    | —     |
| Свой профиль `/auth/me`                    | нет   | да   | да    |
| Чтение оборудования и локаций              | нет   | да   | да    |
| Создание, изменение, удаление оборудования | нет   | нет  | да    |
| Создание, изменение, удаление локаций      | нет   | нет  | да    |
| Чтение перемещений                         | нет   | да   | да    |
| Создание перемещения                       | нет   | да   | да    |
| Список пользователей                       | нет   | нет  | да    |

Публичная регистрация всегда создаёт `USER`. Роль из тела запроса игнорируется. `passwordHash` не возвращается, а `movedById` берётся из JWT. История перемещений через API не редактируется и не удаляется.

## Формат ответов

Список:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

Один объект:

```json
{
  "data": {}
}
```

Ошибка:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Некорректные данные",
    "details": {
      "issues": []
    }
  },
  "requestId": "..."
}
```

`DELETE` возвращает `200 OK` и JSON, код `204` не используется.

## Коды ошибок

| Код   | Значение                             |
| ----- | ------------------------------------ |
| `400` | Неверные данные или query-параметры  |
| `401` | Нет токена, токен неверный или истёк |
| `403` | Недостаточно прав                    |
| `404` | Объект или маршрут не найден         |
| `409` | Конфликт уникальности или связей     |
| `429` | Превышен лимит запросов              |
| `500` | Внутренняя ошибка                    |

Машинные коды: `VALIDATION_ERROR`, `INVALID_JSON`, `UNAUTHORIZED`, `INVALID_TOKEN`, `INVALID_CREDENTIALS`, `FORBIDDEN`, `NOT_FOUND`, `EMAIL_ALREADY_EXISTS`, `UNIQUE_CONSTRAINT`, `RELATION_CONSTRAINT`, `INVALID_INCLUDE`, `LOCATION_MISMATCH`, `LOCATION_IN_USE`, `EQUIPMENT_NOT_FOUND`, `LOCATION_NOT_FOUND`, `MOVEMENT_NOT_FOUND`, `USER_NOT_FOUND`, `RATE_LIMIT_EXCEEDED`, `INTERNAL_ERROR`.

## Маршруты

Базовый префикс — `/api`.

| Метод  | Путь                 | Доступ      |
| ------ | -------------------- | ----------- |
| POST   | `/api/auth/register` | guest       |
| POST   | `/api/auth/login`    | guest       |
| GET    | `/api/auth/me`       | user, admin |
| GET    | `/api/equipment`     | user, admin |
| GET    | `/api/equipment/:id` | user, admin |
| POST   | `/api/equipment`     | admin       |
| PATCH  | `/api/equipment/:id` | admin       |
| DELETE | `/api/equipment/:id` | admin       |
| GET    | `/api/locations`     | user, admin |
| GET    | `/api/locations/:id` | user, admin |
| POST   | `/api/locations`     | admin       |
| PATCH  | `/api/locations/:id` | admin       |
| DELETE | `/api/locations/:id` | admin       |
| GET    | `/api/movements`     | user, admin |
| GET    | `/api/movements/:id` | user, admin |
| POST   | `/api/movements`     | user, admin |
| GET    | `/api/users`         | admin       |
| GET    | `/api/health`        | guest       |

## Auth

### POST `/api/auth/register`

Создаёт пользователя с ролью `USER`.

```json
{
  "email": "student@example.com",
  "fullName": "Иван Петров",
  "password": "Password123!"
}
```

Ответ `201`: `accessToken` и пользователь без `passwordHash`.

Ошибки: `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`.

### POST `/api/auth/login`

```json
{
  "email": "admin@example.com",
  "password": "Admin12345!"
}
```

Ответ `200`: `accessToken` и пользователь без `passwordHash`.

Ошибки: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`.

### GET `/api/auth/me`

Заголовок `Authorization: Bearer <accessToken>`.

Ответ `200`: текущий пользователь.

Ошибки: `401 UNAUTHORIZED`, `401 INVALID_TOKEN`.

## Equipment

### GET `/api/equipment`

Доступ: `USER`, `ADMIN`.

| Параметр     | Тип    | Значение                                                                  |
| ------------ | ------ | ------------------------------------------------------------------------- |
| `page`       | число  | Страница, по умолчанию `1`                                                |
| `limit`      | число  | Размер страницы, от `1` до `100`                                          |
| `status`     | enum   | `IN_STOCK`, `IN_USE`, `UNDER_REPAIR`, `WRITTEN_OFF`                       |
| `type`       | enum   | `LAPTOP`, `MONITOR`, `PRINTER`, `NETWORK`, `OTHER`                        |
| `locationId` | uuid   | Фильтр по текущей локации                                                 |
| `search`     | строка | Поиск по названию, инвентарному и серийному номеру, модели, производителю |
| `sort`       | enum   | `createdAt`, `updatedAt`, `name`, `inventoryNumber`, `price`              |
| `order`      | enum   | `asc`, `desc`                                                             |
| `include`    | строка | `location`, `movements`                                                   |

```text
GET /api/equipment?page=1&limit=10&status=IN_STOCK&search=Dell&include=location
```

Ответ `200`: список с `meta`.

Ошибки: `400 VALIDATION_ERROR`, `400 INVALID_INCLUDE`, `401`, `403`.

### GET `/api/equipment/:id`

Возвращает оборудование с текущей локацией и последними перемещениями. В `movements` есть `movedBy`, `fromLocation` и `toLocation`.

Ошибки: `400 VALIDATION_ERROR`, `404 EQUIPMENT_NOT_FOUND`.

### POST `/api/equipment`

Доступ: `ADMIN`.

```json
{
  "inventoryNumber": "INV-100",
  "name": "Ноутбук Lenovo ThinkPad",
  "type": "LAPTOP",
  "status": "IN_STOCK",
  "serialNumber": "SN-100",
  "model": "T14 Gen 5",
  "manufacturer": "Lenovo",
  "purchaseDate": "2026-01-15",
  "price": "145000.00",
  "locationId": "uuid"
}
```

Обязательны `inventoryNumber` и `name`. По умолчанию `type` равен `OTHER`, `status` — `IN_STOCK`.

Ответ `201`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 LOCATION_NOT_FOUND`, `409 UNIQUE_CONSTRAINT`.

### PATCH `/api/equipment/:id`

Доступ: `ADMIN`. Передаётся только изменяемая часть:

```json
{
  "status": "UNDER_REPAIR",
  "price": "1500.50"
}
```

Ответ `200`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 EQUIPMENT_NOT_FOUND`, `404 LOCATION_NOT_FOUND`, `409 UNIQUE_CONSTRAINT`.

### DELETE `/api/equipment/:id`

Доступ: `ADMIN`.

```json
{
  "data": {
    "id": "uuid",
    "deleted": true
  }
}
```

История перемещений удаляется каскадно. Ошибки: `403 FORBIDDEN`, `404 EQUIPMENT_NOT_FOUND`.

## Locations

### GET `/api/locations`

Доступ: `USER`, `ADMIN`. Query-параметры: `page`, `limit`, `search`, `include=equipment`.

Ответ `200`: список с `_count` по оборудованию и перемещениям.

### GET `/api/locations/:id`

Возвращает локацию, `_count` и оборудование, которое сейчас в ней находится.

Ошибки: `404 LOCATION_NOT_FOUND`.

### POST `/api/locations`

Доступ: `ADMIN`.

```json
{
  "name": "Офис 210",
  "description": "Рабочий кабинет",
  "building": "Корпус B",
  "room": "210"
}
```

Обязательно только `name`. Ответ `201`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `409 UNIQUE_CONSTRAINT`.

### PATCH `/api/locations/:id`

Доступ: `ADMIN`. Ответ `200`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 LOCATION_NOT_FOUND`, `409 UNIQUE_CONSTRAINT`.

### DELETE `/api/locations/:id`

Доступ: `ADMIN`. Ответ `200` и `{ "data": { "id": "uuid", "deleted": true } }`.

Если на локацию ссылаются перемещения, вернётся `409 LOCATION_IN_USE`. Оборудование с этой текущей локацией получит `locationId = null`.

## Movements

### GET `/api/movements`

Доступ: `USER`, `ADMIN`.

| Параметр             | Тип                                                  |
| -------------------- | ---------------------------------------------------- |
| `page`, `limit`      | пагинация                                            |
| `equipmentId`        | uuid                                                 |
| `movedById`          | uuid                                                 |
| `fromLocationId`     | uuid                                                 |
| `toLocationId`       | uuid                                                 |
| `dateFrom`, `dateTo` | дата                                                 |
| `include`            | `equipment`, `fromLocation`, `toLocation`, `movedBy` |

```text
GET /api/movements?equipmentId=uuid&include=equipment,fromLocation,toLocation,movedBy
```

### GET `/api/movements/:id`

Возвращает перемещение с оборудованием, локациями и пользователем.

Ошибки: `404 MOVEMENT_NOT_FOUND`.

### POST `/api/movements`

Доступ: `USER`, `ADMIN`.

```json
{
  "equipmentId": "uuid",
  "toLocationId": "uuid",
  "fromLocationId": "uuid",
  "movedAt": "2026-11-15T10:00:00.000Z",
  "note": "Выдан сотруднику"
}
```

Обязательны `equipmentId` и `toLocationId`. `fromLocationId`, `movedAt` и `note` необязательны. `movedById` из тела запроса игнорируется.

Создание идёт в транзакции: проверяются оборудование и локация назначения, затем создаётся `Movement`, обновляется `Equipment.locationId`, а статус `IN_STOCK` меняется на `IN_USE`.

Ответ `201`.

Ошибки: `400 VALIDATION_ERROR`, `404 EQUIPMENT_NOT_FOUND`, `404 LOCATION_NOT_FOUND`, `409 LOCATION_MISMATCH`.

## Users

### GET `/api/users`

Доступ: `ADMIN`. Query-параметры: `page`, `limit`, `search`.

Возвращает пользователей без `passwordHash`.

Ошибки: `401`, `403 FORBIDDEN`.

## Health

### GET `/api/health`

Доступ: guest. Проверяет подключение к PostgreSQL запросом `SELECT 1`.

```json
{
  "data": {
    "status": "ok",
    "database": "up",
    "timestamp": "..."
  }
}
```

При недоступной базе вернётся `500 INTERNAL_ERROR`.

## Пример запроса с токеном

```bash
curl -X POST http://127.0.0.1:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@example.com\",\"password\":\"Admin12345!\"}"
```

```bash
curl http://127.0.0.1:3000/api/equipment \
  -H "Authorization: Bearer <accessToken>"
```

## Тесты

Подготовка тестовой базы:

```bash
npm run test:prepare
```

Запуск:

```bash
npm test
```

Тесты используют `equipment_test`, `node:test` и Supertest. `tests/api.test.js` проверяет health, регистрацию, login, JWT, роли, CRUD, перемещения, каскады, конфликты и ошибки валидации.

Параметры тестовой базы лежат в `.env.test`. Файл не коммитится, создайте его из шаблона:

```bash
cp .env.test.example .env.test
```

```env
NODE_ENV=test
PORT=3001
DATABASE_URL="postgresql://equipment:equipment_dev_password@127.0.0.1:5432/equipment_test?schema=public"
JWT_SECRET="test-only-secret-change-before-production-1a2b3c4d"
JWT_EXPIRES_IN="1h"
LOG_LEVEL=silent
CORS_ORIGIN=*
```

В CI переменные задаются через GitHub Actions.

## CI

Workflow `.github/workflows/ci.yml` поднимает `postgres:18.7`, устанавливает Node.js 26, выполняет `npm ci`, генерирует Prisma Client, применяет миграции, запускает ESLint и тесты.

## Структура проекта

```text
src/
  app.js
  server.js
  config/
    env.js
    logger.js
    prisma.js
  lib/
    http-error.js
    jwt.js
    password.js
  middleware/
    require-auth.js
    require-role.js
    validate.js
    error-handler.js
    not-found.js
    request-id.js
    rate-limit.js
  routes/
    auth.routes.js
    equipment.routes.js
    locations.routes.js
    movements.routes.js
    users.routes.js
    health.routes.js
  controllers/
  services/
  validators/
  utils/
prisma/
  schema.prisma
  seed.js
  migrations/
tests/
public/
  index.html
  app.js
  styles.css
docs/
  er-diagram.md
```

Запрос проходит через `route`, `controller`, `service` и Prisma. Транзакции и сложные запросы находятся в сервисах.

## ER-диаграмма

```mermaid
erDiagram
    User ||--o{ Movement : movedBy
    Location ||--o{ Equipment : currentLocation
    Location ||--o{ Movement : fromLocation
    Location ||--o{ Movement : toLocation
    Equipment ||--o{ Movement : history
```

Полная версия с полями и правилами удаления: `docs/er-diagram.md`.

## Prisma 7

Проект использует `prisma-client-js`, потому что нужен чистый JavaScript. Генератор `prisma-client` рассчитан на TypeScript. `prisma-client-js` помечен как deprecated, но поддерживается в Prisma 7.

Подключение идёт через `@prisma/adapter-pg` и `pg`. URL базы задаётся в `prisma7.config.ts`, а не в `schema.prisma`.

```bash
npx prisma validate
npx prisma generate
npx prisma migrate dev
npx prisma migrate deploy
npx prisma db seed
```
