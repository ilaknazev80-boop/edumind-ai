# EduMind AI

Демонстрационная аналитическая платформа для учебного заведения. В репозитории только синтетические данные.

## Состав
- `frontend/` — React + TypeScript + Vite.
- `backend/` — Express API, расчёт метрик и интеграция с Requesty.
- `database/` — связанные JSON-файлы: студенты, преподаватели, оценки, посещаемость, поведение, мероприятия.

## Локальный запуск
Требуется Node.js 20+.

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
```

Создайте `backend/.env` по примеру `backend/.env.example`, добавьте Requesty API key (для AI-чата; аналитика без ключа тоже работает).

В `frontend/.env`:
```
VITE_API_URL=http://localhost:4000
```

В двух терминалах:
```bash
npm run dev --prefix backend
npm run dev --prefix frontend
```

## Render
1. Создайте публичный GitHub-репозиторий и загрузите содержимое проекта.
2. В Render создайте Web Service из этого репозитория: Root Directory `backend`, Build `npm install`, Start `npm start`.
3. Добавьте `REQUESTY_API_KEY`, `REQUESTY_BASE_URL`, `REQUESTY_MODEL` и `FRONTEND_ORIGIN` в переменные окружения backend.
4. Создайте Static Site: Root Directory `frontend`, Build `npm install && npm run build`, Publish Directory `dist`.
5. Для Static Site установите `VITE_API_URL` равным адресу backend, затем выполните redeploy.
6. В backend `FRONTEND_ORIGIN` укажите адрес опубликованного frontend.

**Важно:** публичный сайт и публичная демо-БД подходят для синтетических данных. Не добавляйте реальные сведения об учащихся. API-ключ Requesty хранится только в секретах Render, не в GitHub и не во frontend.

## Ограничения демо
ИИ формирует аналитические пояснения, а не принимает кадровые или дисциплинарные решения. Флаги риска — сигнал для проверки человеком, не основание для отчисления.
