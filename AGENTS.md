# Project Notes

## Windows Command Limits

- This repo is often edited on Windows.
- Avoid very large one-shot commands or oversized inline patches, because Windows may fail with error `206` ("file name or extension is too long") when the full command payload gets too large.
- Prefer multiple small `apply_patch` edits over one huge patch.
- If a change is large, split it by file or by logical section.
- If path length becomes part of the problem, prefer working from a shorter workspace path.

## Stack

- Frontend: Vite + React in `src/`.
- Backend: Express + SQLite in `server/`.
- The app uses Chinese UI copy and `zh-cn` dayjs locale by default.

## Entry Points

- Frontend entry: `src/main.jsx`
- Main frontend shell: `src/App.jsx`
- Backend entry: `server/index.js`
- Backend app setup: `server/app.js`
- Shared backend DB helpers: `server/context.js`
- Backend routes are split by domain under `server/routes/`

## Dependency Notes

- The project is currently working on Node 22.
- `better-sqlite3` should stay on a Node-22-compatible version.
- Vite scripts are intentionally invoked through `node ./node_modules/...` for Windows reliability.

## Editing Preferences

- Prefer keeping backend routes modular instead of growing `server/index.js` again.
- Prefer extracting reusable frontend logic into hooks/components before expanding `src/App.jsx`.
- Keep API routes under `/api`.
- Preserve existing user-facing behavior unless the task explicitly asks for a behavior change.

## Validation

- After code changes, prefer running `npm run build`.
- `npm run test:smoke` is the default lightweight backend regression check.
- Frontend browser smoke test lives in `tests/smoke/frontend.smoke.test.js` and uses `playwright-core` with a system Edge/Chrome executable.
- For backend changes, also prefer a quick startup smoke test with `node server/index.js` and a simple `/api` request when practical.
