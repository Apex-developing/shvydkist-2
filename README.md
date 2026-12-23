# Trainer

PWA «Швидкість на корті»: React, TypeScript, Vite, Supabase.

- Адреса: https://apex-developing.github.io/shvydkist-2/
- Локально: `npm install`, потім `npm run dev`
- Кожен push у `main` збирає й оновлює сайт (`.github/workflows/pages.yml`)

У `.env` лежить лише публічний ключ Supabase. Доступ до даних обмежують правила в базі (Row Level Security). Секретний ключ сюди додавати не можна.
