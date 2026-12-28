# Альпика

## Локальный календарь

Для запуска нужен Node.js 24 или новее. Из корня проекта:

```sh
npm ci
npm run build:local
npm start
```

Откройте [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Express отдаёт собранный лендинг и календарь, SQLite хранит данные в `.alpika/alpika.sqlite`. Недельное расписание, ежегодные выходные и лимит мест заданы в `server/calendar-settings.js`.

## Публичный лендинг и тесты

`npm run build` собирает справочную версию в `dist/`.

```sh
npx playwright install chromium
npm run typecheck
npm test
```
