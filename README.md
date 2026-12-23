# Little Worlds

Mobile-first React, TypeScript, Vite, and Tailwind preview for Cloudberry Island.

## Deploy with Vercel

1. Push this repository to GitHub.
2. In Vercel, import the repository as a new project.
3. Keep the framework preset as Vite. The defaults should be `npm install`, `npm run build`, and `dist` for the output directory.
4. Deploy. Vercel will build each push and provide a preview or production URL.

Node.js and npm are not required on the local computer for this deployment flow; Vercel installs dependencies and builds in its cloud environment.

## Supabase migrations

Database schema changes live in `supabase/migrations/`. The GitHub Actions workflow applies new migrations when they reach `main`, and can also be started manually from the Actions tab.

In GitHub, open **Settings → Secrets and variables → Actions** and add:

- Repository variable `SUPABASE_PROJECT_ID`: the project reference from the Supabase project URL.
- Repository secret `SUPABASE_ACCESS_TOKEN`: a Supabase personal access token.
- Repository secret `SUPABASE_DB_PASSWORD`: the database password for that project.

The workflow targets the project named by `SUPABASE_PROJECT_ID`. Use a staging project first if available. Do not commit credentials or put a service-role key in a `VITE_` variable. The browser uses only the Supabase URL and anon key; row-level security protects the data.

Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Vercel for the client build. Vite explicitly maps only those values into the browser bundle. `.env.example` shows the names for a local environment file.

## Preview status

The screens still use sample data. The migration establishes the initial schema and access policies, but the UI has not yet been connected to persistent Supabase services.

The original logo art is preserved in `assets/logos/`; optimized derivatives are used by the app shell.