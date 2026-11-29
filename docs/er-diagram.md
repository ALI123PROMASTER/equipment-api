# ER-диаграмма

## Mermaid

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

## Связи

| Связь                                     | Тип                   | Правило удаления |
| ----------------------------------------- | --------------------- | ---------------- |
| `Equipment.locationId` → `Location.id`    | many-to-one, nullable | `SetNull`        |
| `Movement.equipmentId` → `Equipment.id`   | many-to-one           | `Cascade`        |
| `Movement.fromLocationId` → `Location.id` | many-to-one, nullable | `Restrict`       |
| `Movement.toLocationId` → `Location.id`   | many-to-one           | `Restrict`       |
| `Movement.movedById` → `User.id`          | many-to-one           | `Restrict`       |

## Почему так

- `Equipment.locationId` хранит только текущее размещение. Вся история — в `Movement`.
- `Movement` — журнал, поэтому он не редактируется и не удаляется через API.
- `Movement.equipmentId` каскадно удаляется вместе с оборудованием, чтобы не оставлять «сирот».
- `Location` нельзя удалить, если на неё ссылаются перемещения: история должна оставаться целостной.
- `User` нельзя удалить, если он автор перемещений. В курсовом удаление пользователей не требуется.

## Enum

```prisma
enum Role {
  USER
  ADMIN
}

enum EquipmentType {
  LAPTOP
  MONITOR
  PRINTER
  NETWORK
  OTHER
}

enum EquipmentStatus {
  IN_STOCK
  IN_USE
  UNDER_REPAIR
  WRITTEN_OFF
}
```
