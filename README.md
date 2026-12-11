# EduMind AI — Static Demo

React + TypeScript + Vite. Вся демонстрационная база синтетическая и включается в frontend-сборку.

## Локальный запуск
Требуется Node.js 20+.

```bash
npm install --prefix frontend
npm run dev --prefix frontend
```

## Render Static Site
- Branch: `main`
- Root Directory: `frontend`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`

Backend не требуется: статистика рассчитывается в браузере из JSON. AI-чат обращается к Requesty напрямую.

## Requesty API key
В AI Assistant вставьте свой Requesty API key. Ключ хранится только в sessionStorage текущей вкладки, не попадает в GitHub и сборку. Но при запросе он передаётся из браузера и виден в DevTools/Network. Используйте только временный демонстрационный ключ с небольшим лимитом, который можно отозвать. Не используйте реальные персональные данные.

Прямой вызов Requesty зависит от разрешения CORS со стороны API. Если браузер блокирует запрос, понадобится небольшой прокси (например Cloudflare Worker).
