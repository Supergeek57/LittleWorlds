
# Little Worlds — Copilot Instructions

## Project overview
Little Worlds is a mobile-first, cross-platform shared-world
app for two people.

It uses customizable animal characters, a shared island,
quests, polls, activity statuses, and shared progression.

## Tech stack
- React
- TypeScript
- Vite
- Tailwind CSS
- Supabase (backend, when introduced)
- Vercel (deployment)

## Architecture
- Use functional React components.
- Use TypeScript strict mode.
- Keep components small and reusable.
- Separate UI components from business logic.
- Keep backend access in service modules.
- Use typed interfaces for all application data.
- Avoid putting database queries directly inside UI components.

## Design rules
- Follow the established minimalist 3D visual direction.
- Use cream, lavender, sage, blush, and sky-blue.
- Prefer rounded corners and subtle shadows.
- Keep layouts mobile-first and responsive.
- Maintain consistent animal character designs.
- Use reusable design tokens.
- Avoid generic dashboard aesthetics.

## Product rules
- There are two users in one shared world.
- Quests have no points, currency, or configurable rewards.
- Completing a quest triggers a character celebration
  and notifies the other person.
- Island destinations unlock through shared activity streaks.
- Previously unlocked destinations remain permanently available.
- Poll results are revealed after both people vote.

## Engineering rules
- Do not introduce unnecessary dependencies.
- Do not hardcode secrets or API keys.
- Keep environment variables in .env files.
- Provide a .env.example file.
- Write tests for important business logic.
- Preserve accessibility and keyboard navigation.
- Ask before making major architectural changes.
