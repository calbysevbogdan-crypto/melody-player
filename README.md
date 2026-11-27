# Melody — музыкальный плеер (Spotify/Yandex Music стиль)

Веб-приложение + PWA (устанавливается как приложение на телефон/ПК).

## Запуск

```bash
npm install
npm run dev
```

- Клиент: http://localhost:5173
- Сервер (API): http://localhost:4000

## Деплой (бесплатно)

**Бэкенд (Render):**
1. Создайте аккаунт на https://render.com
2. New → Web Service → подключите репозиторий, Root Directory: `server`
3. Build: `npm install`, Start: `npm start`
4. Получите URL вида `https://melody-api.onrender.com`

**Фронтенд (Vercel):**
1. Создайте аккаунт на https://vercel.com
2. Import репозиторий, Root Directory: `client`
3. Environment Variable: `VITE_API_URL` = URL бэкенда с Render
4. Deploy → получите домен вида `https://melody.vercel.app`

**Альтернатива:** Netlify (фронтенд) + Railway (бэкенд).

- Воспроизведение аудио (play/pause, next/prev, seek, громкость)
- Shuffle и repeat (none/all/one)
- Загрузка своих треков (mp3 и др.)
- Избранное, плейлисты
- Поиск по трекам/исполнителям
- Метаданные из файлов (название, исполнитель, длительность, обложка)
- Адаптивный интерфейс (мобильные устройства)
- PWA — установка как приложение
