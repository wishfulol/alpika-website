# Архитектура «Альпики»

| Версия | Сборка | Выполнение |
| --- | --- | --- |
| Полная локальная | `npm run build:local` → `dist-local/` | Node.js 24, Express на `127.0.0.1`, SQLite в `.alpika/alpika.sqlite` |
| Публичная | `npm run build` → `dist/` | GitHub Pages отдаёт статические файлы. Браузер выполняет интерактивность лендинга |

`index.html`, `style.css`, `app.js` и `photo-gallery.js` образуют общий лендинг. Режим Vite `calendar` включает календарь, диалог учебной записи и отдельную страницу панели администратора. В публичной сборке расписание находится в HTML и доступно без JavaScript. Workflow Pages публикует только `dist/`.

`server/start.js` запускает Express. `server/app.js` раздаёт локальную сборку и реализует календарь и запись. `server/admin.js` управляет учётной записью, сессией, списком и отменой. `server/calendar-settings.js` задаёт недельное расписание, ежегодные выходные и лимит мест. Дата и время рассчитываются для Йошкар-Олы. Для сохранения и отмены используется транзакция `BEGIN IMMEDIATE`, внутри которой сервер проверяет состояние тренировки и записи.

## Схема SQLite

| Таблица | Поля | Ограничения |
| --- | --- | --- |
| `administrator` | `id INTEGER`, `email TEXT`, `phone TEXT`, `salt BLOB`, `password_hash BLOB` | Первичный ключ `id = 1`. Почта и телефон нормализованы. Соль и хэш Scrypt обязательны |
| `bookings` | `id INTEGER`, `training_id TEXT`, `status TEXT`, `participant TEXT`, `phone TEXT`, `email TEXT`, `created_at TEXT`, `attempt_id TEXT`, `cancelled_at TEXT` | Первичный ключ `id`. Обязательны `training_id` и `status` со значением `confirmed` или `cancelled`. Контакты и время старых записей могут быть `NULL` |

`training_id` имеет формат `YYYY-MM-DDTHH:mm-kids` или `YYYY-MM-DDTHH:mm-all`. Тренировки вычисляются из настроек. Между таблицами нет внешних ключей. Индекс `bookings_confirmed_by_training` ускоряет подсчёт действующих записей. Уникальный индекс `bookings_by_attempt` защищает повтор одной отправки. Отмена сохраняет строку и время отмены. Сессии хранятся в памяти процесса.

## HTTP API локальной версии

Запись, регистрация и вход принимают `application/json` размером до 8 КБ. Все административные POST требуют `Origin`, совпадающий с локальным адресом сервера. Для защищённых операций браузер передаёт cookie `alpika_admin` с атрибутами `HttpOnly` и `SameSite=Strict`.

| Метод и путь | Вход | Успех | Ошибки |
| --- | --- | --- | --- |
| `GET /api/calendar` | — | `200` с `from`, `through`, `capacity`, `weeklySchedule`, `trainings`. У тренировки есть `id`, `date`, `time`, `group`, `started`, `freeSeats` | `500` |
| `POST /api/bookings` | `trainingId`, `participant`, `phone`, `email`. Необязательный заголовок `Idempotency-Key` в формате UUID | `201` с `status: "confirmed"` и `training` (`id`, `date`, `time`, `group`) | `400`, `409` недоступная тренировка, `413`, `422` поля, `500` |
| `POST /api/admin/register` | `email`, `phone`, `password` | `201` | `400`, `403`, `409` регистрация закрыта, `413`, `422`, `500` |
| `POST /api/admin/login` | `identifier` (почта или телефон), `password` | `204` и cookie на 8 часов | `400`, `401`, `403`, `413`, `500` |
| `GET /api/admin/bookings` | Сессия | `200` с `bookings`. В каждой записи `id`, `participant`, `phone`, `email`, `status`, `training`, `canCancel` | `401`, `500` |
| `POST /api/admin/bookings/:id/cancel` | Сессия и идентификатор записи | `204` | `400`, `401`, `403`, `404`, `409` повторная или запоздалая отмена, `500` |
| `POST /api/admin/logout` | Сессия | `204`, отзыв сессии и очистка cookie | `401`, `403`, `500` |

Ошибки полей имеют вид `{ errors: { поле: "сообщение" } }`. Остальные JSON-ошибки возвращают `{ message: "сообщение" }`. Ответы API используют `Cache-Control: no-store`.

После потери ответа можно повторить запрос с тем же `Idempotency-Key` и теми же данными. Для сохранившейся подтверждённой записи сервер снова возвращает `201`, место второй раз не списывается. Если данные изменились или запись уже отменена, повтор с этим ключом возвращает `400`.
