# ER-диаграмма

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

## Правила удаления

- `Equipment.locationId` хранит только текущее размещение, история лежит в `Movement`.
- `Movement` — журнал, поэтому через API он не редактируется и не удаляется.
- `Movement.equipmentId` удаляется каскадно вместе с оборудованием.
- `Location` нельзя удалить, если на неё ссылаются перемещения.
- `User` нельзя удалить, если он автор перемещений.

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
