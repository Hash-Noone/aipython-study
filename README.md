# AIPython Studio

Study AI with step-by-step quizzes for all 18 AIPython chapters and four applied labs on NumPy, pandas, data cleaning, and retrieval-augmented generation. The VS Code-style workspace runs editable Python in the browser with Pyodide. Use the studio as a guest, or sign in to save your progress, last location, quiz filter, and theme across devices.

## Run locally

Use Node.js 20.19+ or 22.12+. For sign-in and syncing, create a PostgreSQL database, then start the API in a separate terminal:

```sh
npm install
DATABASE_URL=postgresql://localhost/aipython_study npm run dev:server
```

Start the frontend (the API is optional for guest use):

```sh
npm run dev
```

Run `npm run build` to type-check and generate `dist/`, then `npm start` to serve both the API and the built app. The server creates its tables on startup. Production requires a stable `JWT_SECRET` of at least 32 bytes.

Run `TEST_DATABASE_URL=postgresql://localhost/aipython_study_test npm test` to test the API against a test database. The tests create and remove an isolated PostgreSQL schema.

Render deployment uses a Node web service configured in `render.yaml`. Supply its own PostgreSQL `DATABASE_URL`; a static site cannot run the API and must be replaced by a web service.

## Attribution

The PDF-aligned curriculum and adapted examples are based on [*AIPython* v0.9.18](https://aipython.org/) by David L. Poole and Alan K. Mackworth. The AIPython code and adaptations are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Examples in this project have been simplified for browser-based practice.
