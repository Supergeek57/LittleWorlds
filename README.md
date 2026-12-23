# Little Worlds

Mobile-first React, TypeScript, Vite, and Tailwind preview for Cloudberry Island.

## Deploy with Vercel

1. Push this repository to GitHub.
2. In Vercel, import the repository as a new project.
3. Keep the framework preset as Vite. The defaults should be `npm install`, `npm run build`, and `dist` for the output directory.
4. Deploy. Vercel will build each push and provide a preview or production URL.

Node.js and npm are not required on the local computer for this deployment flow; Vercel installs dependencies and builds in its cloud environment.

## Preview status

The current screens use sample data only. Nothing is saved or synchronized between people yet. Supabase is not connected; `.env.example` lists the client-side variables that will be needed when integration is added. Never put a Supabase service-role key in a `VITE_` variable or browser code.

The original logo art is preserved in `assets/logos/`; optimized derivatives are used by the app shell.