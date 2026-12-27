# Ёлка на грани

Кооперативная и дуэльная игра на качающейся новогодней ёлке: гирлянда, физика, куранты.
Мультиплеер P2P по коду комнаты через WebRTC, сигнализация через собственный WebSocket-сервер.

## Состав

- `app-web/` — исходники на React + Three.js (Vite), авторский проект из Google AI Studio
- `android/` — обёртка для Android: WebView на виртуальном https-домене, локальная сборка в assets
- релиз `v1.0.0` — готовый подписанный APK

## Сборка APK

```
cd app-web && npm install --legacy-peer-deps && npx vite build --base ./
cp -r dist/* ../android/app/src/main/assets/
cd ../android && gradle assembleRelease
```

## Сетевая игра

Сигнальный сервер — `server.ts` (Express + ws, путь `/ws`). Для игры через интернет
нужен запущенный сервер: `npm install && npm start`, адрес передаётся странице
через `window.ELKA_SIGNAL_URL`.
