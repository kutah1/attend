PS C:\Users\james\Desktop\attendance\backend2> npm run dev

> backend2@1.0.0 dev
> nodemon server.js

[nodemon] 3.1.10
[nodemon] to restart at any time, enter `rs`
[nodemon] watching path(s): *.*
[nodemon] watching extensions: js,mjs,cjs,json
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (5) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
Initializing Supabase client...
Supabase client initialized successfully.
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
[dotenv@17.2.2] injecting env (0) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
Database initialized successfully
Migration 20250926000000_create_gamification_tables already applied, skipping
Migration 20250927000000_add_period_to_gamification_charts already applied, skipping
Applying SQL migration: 20250928000000_implement_new_plan
Failed to apply SQL migration 20250928000000_implement_new_plan: [Error: SQLITE_ERROR: near "EXTENSION": syntax error] {
  errno: 1,
  code: 'SQLITE_ERROR'
}
Error running migrations: [Error: SQLITE_ERROR: near "EXTENSION": syntax error] {
  errno: 1,
  code: 'SQLITE_ERROR'
}
Failed to initialize database or run migrations: [Error: SQLITE_ERROR: near "EXTENSION": syntax error] {
  errno: 1,
  code: 'SQLITE_ERROR'
}
[nodemon] app crashed - waiting for file changes before starting...
