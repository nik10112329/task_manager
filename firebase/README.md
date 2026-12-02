# Накатка моделей в Firestore (Task Manager)

Этот каталог содержит скрипт и конфиг для приведения базы Firestore в
соответствие с Flutter-моделями приложения.

Целевой проект — **taskmanager-b1ac6** (миграция со старого корпоративного
`task-manager-98539`, доступ к которому отсутствует).

## Что где

| Файл | Назначение |
| --- | --- |
| `seed_firestore.js` | Node.js-скрипт: создаёт коллекции и примеры документов в точном соответствии с моделями |
| `package.json` | Зависимость `firebase-admin` и команда `npm run seed` |
| `../firestore.indexes.json` | Составные (composite) индексы для запросов из приложения |

## Модели → коллекции

| Коллекция Firestore | Flutter-модель | Файл |
| --- | --- | --- |
| `projects` | `TMProject` | `lib/features/project/models/project/project.dart` |
| `tasks` (плоская) | `TMTask` | `lib/features/home/models/task/task.dart` |
| `projects/{projectId}/tasks` | `TMTask` | (подколлекция, дублируется при добавлении) |
| `tags` | `TMTaskTag` | `lib/features/tags/models/tag/tag.dart` |
| `users` | `TMUser` | `lib/app/auth/model/user_model.dart` |
| `users/{userId}/rustoreTokens` | `{ token, platform, updatedAt }` | — |
| `users/{userId}/fcmTokens` | `{ token, platform, updatedAt }` | — |

**Не хранятся в Firestore** (поэтому не сидируются): `TMNotification`,
`Token`, `Tokens`, `AppMetaData`.

## Важные особенности типов полей

- Даты у `TMTask` и `TMProject` — это **Firestore Timestamp**
  (`archived_at`, `created_at`, `updated_at`, `start_date`, `end_date`).
- Даты у `TMUser` (`createdAt`, `lastLoginAt`) — **ISO-8601 строки**, не Timestamp.
- `TMTask.status` хранится как **имя Dart-перечисления**:
  `todo`, `inProgress`, `onReview`, `done`, `blocked`, `cancelled`
  (потому что `TMTaskStatusConverter.toJson` возвращает `object.name`).
- У `TMTask` поля `projectId` и `tagsIds` пишутся **camelCase**, остальные — snake_case.
- Цвет тега `TMTaskTag.color` — hex-строка **без альфа-канала** (например `4474C0`).
- Поле `tags.is_default` не входит в `TMTaskTag.toJson`, но используется в
  `FirebaseClient.fetchProjectTags()` → `_fetchDefaultTags()`; сид его заполняет.

## Запуск

Установите зависимость (один раз):

```powershell
cd firebase
npm install
```

### Против эмулятора (для локальной отладки)

```powershell
$env:FIRESTORE_EMULATOR_HOST = "localhost:8080"
npm run seed
```

### Против реального проекта (prod)

Понадобится ключ сервисного аккаунта
(Firebase Console → Project settings → Service accounts → Generate new private key):

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\serviceAccountKey.json"
npm run seed
```

Скрипт идемпотентный: документы имеют фиксированные id, повторный запуск
перезаписывает (upsert) данные, а не дублирует.

## Индексы

Составные индексы, нужные приложению, уже добавлены в
[`firestore.indexes.json`](../firestore.indexes.json). Применить их:

```powershell
firebase deploy --only firestore:indexes
```

Они покрывают запросы из `lib/app/clients/google_client/firebase_client.dart`:

- `tasks`: `projectId ASC + created_at DESC` — `fetchTasks()`
- `tasks`: `owner_id ASC + created_at DESC` — `fetchUserTasks()`

> ⚠️ В `fetchUserTasks()` в коде запрос написан как
> `.where('ownerId', ...).orderBy('createdAt', ...)` — это camelCase, а модель
> сериализует `owner_id` и `created_at`. Индекс добавлен под **правильные** имена
> полей (`owner_id`, `created_at`); сам запрос стоит поправить на snake_case,
> иначе он вернёт пустой результат.

## Правила безопасности

`firestore.rules` сейчас открыт для разработки (`allow read, write: if true`).
Скрипт его не меняет.
