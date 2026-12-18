# Event Ticketing Platform

Aplicație web dezvoltată în Next.js pentru gestionarea și vânzarea de bilete la evenimente.

## Setup local

Instalează dependențele și pornește serverul de development:

```bash
npm install
npm run dev
```

Intră pe `http://localhost:3000`. Pagina principală este în `app/page.tsx` și se actualizează automat pe măsură ce editezi fișierele.

## Structură & notițe

- Routing-ul și paginile sunt în `app/`.
- Orice push sau merge pe `main` va declanșa automat deploy-ul.
- Variabilele de mediu (plăți, DB, chei API etc.) se pun în `.env.local` — ai grijă să nu le comiți în repo.

## Resurse utile

- [Next.js Docs](https://nextjs.org/docs)
- [Next.js Learn](https://nextjs.org/learn)
