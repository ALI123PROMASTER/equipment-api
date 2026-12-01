# REST API для системы учёта оборудования

Учебный проект по ПМ4: REST API на Node.js, Express, Prisma и PostgreSQL. API хранит оборудование, локации и историю перемещений, поддерживает регистрацию, вход, JWT и роли `USER` и `ADMIN`.

Фронтенда нет. Клиентом выступает Postman, `curl` или любое другое приложение.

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

## Требования

- Node.js 26 LTS.
- PostgreSQL 18.7 или Docker Compose.
- npm 11+.

Проверка версий:

```bash
node --version
npm --version
```

## Быстрый запуск

### 1. Установить зависимости

```bash
npm install
```

### 2. Создать `.env`

Скопировать `.env.example` в `.env` и заменить значения:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://equipment:change_me@127.0.0.1:5432/equipment?schema=public"
JWT_SECRET="change_me_to_a_long_random_string"
JWT_EXPIRES_IN="1h"
LOG_LEVEL=info
CORS_ORIGIN=*
```

`JWT_SECRET` должен быть не короче 32 символов. `.env` не коммитится.

### 3. Поднять PostgreSQL

Вариант с Docker:

```bash
docker compose up -d
```

`compose.yaml` запускает `postgres:18.7`, создаёт базу `equipment` и тестовую базу `equipment_test`. Пароль по умолчанию — `equipment_dev_password`.

Вариант с нативным PostgreSQL:

```sql
CREATE ROLE equipment LOGIN PASSWORD 'equipment_dev_password';
ALTER ROLE equipment CREATEDB;
CREATE DATABASE equipment OWNER equipment;
CREATE DATABASE equipment_test OWNER equipment;
```

`CREATEDB` нужен Prisma для shadow database при `prisma migrate dev`.

### 4. Применить схему и заполнить базу

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

Во время разработки можно использовать `npx prisma migrate dev`.

### 5. Запустить API

```bash
npm run dev
```

Или без watch:

```bash
npm start
```

Проверка:

```bash
curl http://127.0.0.1:3000/api/health
```

Ожидаемый ответ:

```json
{
  "data": {
    "status": "ok",
    "database": "up",
    "timestamp": "2026-11-15T18:00:00.000Z"
  }
}
```

## Тестовые пользователи

После `prisma db seed`:

| Роль  | Email               | Пароль        |
| ----- | ------------------- | ------------- |
| ADMIN | `admin@example.com` | `Admin12345!` |
| USER  | `user@example.com`  | `User12345!`  |

Пароли в базе хранятся только в виде Argon2id-хеша.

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

Правила:

- Публичная регистрация всегда создаёт `USER`. Роль из body игнорируется.
- `passwordHash` не возвращается ни в одном ответе.
- `movedById` берётся из JWT, а не из body.
- Проверка ролей выполняется на сервере через `requireRole('ADMIN')`.
- История перемещений не редактируется и не удаляется через API.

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

`DELETE` возвращает `200 OK` и JSON. Код `204` не используется.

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

Основные машинные коды: `VALIDATION_ERROR`, `UNAUTHORIZED`, `INVALID_TOKEN`, `FORBIDDEN`, `NOT_FOUND`, `UNIQUE_CONSTRAINT`, `RELATION_CONSTRAINT`, `INVALID_INCLUDE`, `LOCATION_MISMATCH`, `LOCATION_IN_USE`, `RATE_LIMIT_EXCEEDED`.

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

Регистрирует пользователя с ролью `USER`.

Тело:

```json
{
  "email": "student@example.com",
  "fullName": "Иван Петров",
  "password": "Password123!"
}
```

Успех: `201 Created`.

```json
{
  "data": {
    "accessToken": "...",
    "user": {
      "id": "uuid",
      "email": "student@example.com",
      "fullName": "Иван Петров",
      "role": "USER",
      "createdAt": "...",
      "updatedAt": "..."
    }
  }
}
```

Ошибки: `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`.

### POST `/api/auth/login`

Тело:

```json
{
  "email": "admin@example.com",
  "password": "Admin12345!"
}
```

Успех: `200 OK`, возвращает `accessToken` и пользователя без `passwordHash`.

Ошибки: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`.

### GET `/api/auth/me`

Заголовок:

```text
Authorization: Bearer <accessToken>
```

Успех: `200 OK`, возвращает текущего пользователя.

Ошибки: `401 UNAUTHORIZED`, `401 INVALID_TOKEN`.

## Equipment

### GET `/api/equipment`

Доступ: `USER`, `ADMIN`.

Query-параметры:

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

Пример:

```text
GET /api/equipment?page=1&limit=10&status=IN_STOCK&search=Dell&include=location
```

Успех: `200 OK`, список с `meta`.

Ошибки: `400 VALIDATION_ERROR`, `400 INVALID_INCLUDE`, `401`, `403`.

### GET `/api/equipment/:id`

Доступ: `USER`, `ADMIN`.

Возвращает оборудование с текущей локацией и последними перемещениями. Поле `movements` содержит историю с `movedBy`, `fromLocation`, `toLocation`.

Ошибки: `400 VALIDATION_ERROR`, `404 EQUIPMENT_NOT_FOUND`.

### POST `/api/equipment`

Доступ: `ADMIN`.

Тело:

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

Обязательные поля: `inventoryNumber`, `name`. Остальные необязательные. `type` по умолчанию `OTHER`, `status` — `IN_STOCK`.

Успех: `201 Created`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 LOCATION_NOT_FOUND`, `409 UNIQUE_CONSTRAINT`.

### PATCH `/api/equipment/:id`

Доступ: `ADMIN`.

Передаётся только изменяемая часть:

```json
{
  "status": "UNDER_REPAIR",
  "price": "1500.50"
}
```

Успех: `200 OK`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 EQUIPMENT_NOT_FOUND`, `404 LOCATION_NOT_FOUND`, `409 UNIQUE_CONSTRAINT`.

### DELETE `/api/equipment/:id`

Доступ: `ADMIN`.

Успех: `200 OK`.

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

Доступ: `USER`, `ADMIN`.

Query-параметры: `page`, `limit`, `search`, `include=equipment`.

Успех: `200 OK`, список с `_count` по оборудованию и перемещениям.

### GET `/api/locations/:id`

Доступ: `USER`, `ADMIN`.

Возвращает локацию, `_count` и оборудование, которое сейчас находится в ней.

Ошибки: `404 LOCATION_NOT_FOUND`.

### POST `/api/locations`

Доступ: `ADMIN`.

Тело:

```json
{
  "name": "Офис 210",
  "description": "Рабочий кабинет",
  "building": "Корпус B",
  "room": "210"
}
```

Обязательное поле: `name`.

Успех: `201 Created`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `409 UNIQUE_CONSTRAINT`.

### PATCH `/api/locations/:id`

Доступ: `ADMIN`.

Успех: `200 OK`.

Ошибки: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 LOCATION_NOT_FOUND`, `409 UNIQUE_CONSTRAINT`.

### DELETE `/api/locations/:id`

Доступ: `ADMIN`.

Успех: `200 OK` и `{ "data": { "id": "uuid", "deleted": true } }`.

Если на локацию ссылаются перемещения, возвращается `409 LOCATION_IN_USE`. Оборудование, у которого эта локация была текущей, получает `locationId = null`.

## Movements

### GET `/api/movements`

Доступ: `USER`, `ADMIN`.

Query-параметры:

| Параметр             | Тип                                                  |
| -------------------- | ---------------------------------------------------- |
| `page`, `limit`      | пагинация                                            |
| `equipmentId`        | uuid                                                 |
| `movedById`          | uuid                                                 |
| `fromLocationId`     | uuid                                                 |
| `toLocationId`       | uuid                                                 |
| `dateFrom`, `dateTo` | дата                                                 |
| `include`            | `equipment`, `fromLocation`, `toLocation`, `movedBy` |

Пример:

```text
GET /api/movements?equipmentId=uuid&include=equipment,fromLocation,toLocation,movedBy
```

Успех: `200 OK`.

### GET `/api/movements/:id`

Доступ: `USER`, `ADMIN`.

Возвращает перемещение с оборудованием, локациями и пользователем.

Ошибки: `404 MOVEMENT_NOT_FOUND`.

### POST `/api/movements`

Доступ: `USER`, `ADMIN`.

Тело:

```json
{
  "equipmentId": "uuid",
  "toLocationId": "uuid",
  "fromLocationId": "uuid",
  "movedAt": "2026-11-15T10:00:00.000Z",
  "note": "Выдан сотруднику"
}
```

Обязательные поля: `equipmentId`, `toLocationId`. `fromLocationId`, `movedAt` и `note` необязательные. `movedById` из body игнорируется.

Создание выполняется в транзакции:

1. Проверяется оборудование.
2. Проверяется локация назначения.
3. Если передан `fromLocationId`, он должен совпадать с текущей локацией оборудования.
4. Создаётся запись `Movement`.
5. Обновляется `Equipment.locationId`.
6. Если статус был `IN_STOCK`, он становится `IN_USE`.

Успех: `201 Created`.

Ошибки: `400 VALIDATION_ERROR`, `404 EQUIPMENT_NOT_FOUND`, `404 LOCATION_NOT_FOUND`, `409 LOCATION_MISMATCH`.

## Users

### GET `/api/users`

Доступ: `ADMIN`.

Query-параметры: `page`, `limit`, `search`.

Возвращает пользователей без `passwordHash`.

Ошибки: `401`, `403 FORBIDDEN`.

## Health

### GET `/api/health`

Доступ: guest.

Проверяет подключение к PostgreSQL запросом `SELECT 1`.

Успех: `200 OK`.

```json
{
  "data": {
    "status": "ok",
    "database": "up",
    "timestamp": "..."
  }
}
```

Ошибка при недоступной базе: `500 INTERNAL_ERROR`.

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

Подготовить тестовую базу:

```bash
npm run test:prepare
```

Запустить тесты:

```bash
npm test
```

Тесты используют `equipment_test`, `node:test` и Supertest. Файл `tests/api.test.js` проверяет health, регистрацию, login, JWT, роли, CRUD, перемещения, каскады, конфликты и ошибки валидации.

Тестовая база задаётся в `.env.test`:

```env
DATABASE_URL="postgresql://equipment:equipment_dev_password@127.0.0.1:5432/equipment_test?schema=public"
JWT_SECRET="test-only-secret-change-before-production-1a2b3c4d"
NODE_ENV=test
LOG_LEVEL=silent
```

В CI переменные задаются через GitHub Actions.

## CI

Workflow `.github/workflows/ci.yml`:

- поднимает `postgres:18.7` как service;
- устанавливает Node.js 26;
- выполняет `npm ci`;
- генерирует Prisma Client;
- применяет миграции к `equipment_test`;
- запускает ESLint и тесты.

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
docs/
  er-diagram.md
```

Слои: `route → controller → service → Prisma → PostgreSQL`. В контроллерах нет транзакций и сложных запросов, они находятся в сервисах.

## ER-диаграмма

```mermaid
erDiagram
    User ||--o{ Movement : movedBy
    Location ||--o{ Equipment : currentLocation
    Location ||--o{ Movement : fromLocation
    Location ||--o{ Movement : toLocation
    Equipment ||--o{ Movement : history

    User {
        uuid id PK
        string email UK
        string fullName
        string passwordHash
        Role role
        datetime createdAt
        datetime updatedAt
    }

    Location {
        uuid id PK
        string name UK
        string description
        string building
        string room
        datetime createdAt
        datetime updatedAt
    }

    Equipment {
        uuid id PK
        string inventoryNumber UK
        string name
        EquipmentType type
        EquipmentStatus status
        string serialNumber UK
        string model
        string manufacturer
        datetime purchaseDate
        decimal price
        uuid locationId FK
        datetime createdAt
        datetime updatedAt
    }

    Movement {
        uuid id PK
        uuid equipmentId FK
        uuid fromLocationId FK
        uuid toLocationId FK
        uuid movedById FK
        datetime movedAt
        string note
        datetime createdAt
    }
```

Полная версия: `docs/er-diagram.md`.

## Prisma 7

Проект использует `prisma-client-js`, потому что требуется чистый JavaScript. Новый генератор `prisma-client` рассчитан на TypeScript. Генератор `prisma-client-js` помечен как deprecated, но поддерживается в Prisma 7 и подходит для учебного проекта.

Подключение к базе идёт через `@prisma/adapter-pg` и `pg`. URL базы задаётся в `prisma7.config.ts`, а не в `schema.prisma`.

Команды:

```bash
npx prisma validate
npx prisma generate
npx prisma migrate dev
npx prisma migrate deploy
npx prisma db seed
```

## Ограничения

- Нет фронтенда.
- Нет refresh token.
- Нет восстановления пароля.
- Нет мягкого удаления.
- Нет загрузки файлов.
- Нет уведомлений.

Дополнительные функции не заменяют обязательные требования: CRUD, Prisma, PostgreSQL, JWT, роли, валидацию, обработку ошибок, README и защиту.
