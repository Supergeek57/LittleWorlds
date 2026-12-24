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

## Web push setup

The app uses standard Web Push for Android Chrome and iOS/iPadOS Home Screen apps (16.4+). Notifications are opt-in from **More → Push notifications**. No separate push vendor is used. iOS users must install the site to the Home Screen and allow notifications; Android users allow notifications in Chrome.

Generate a VAPID key pair in a GitHub Codespace terminal (this does not install Node on the local computer):

```sh
npx --yes web-push generate-vapid-keys
```

Keep the private key secret. In GitHub **Settings → Secrets and variables → Actions**, configure:

- Repository variable `VAPID_PUBLIC_KEY`: the generated public key.
- Repository variable `VAPID_SUBJECT`: a contact URI such as `mailto:you@example.com`.
- Repository secret `VAPID_PRIVATE_KEY`: the generated private key.
- Repository secret `PUSH_CRON_SECRET`: a random value generated with `openssl rand -hex 32` in the Codespace.
- Existing `SUPABASE_PROJECT_ID` variable and `SUPABASE_ACCESS_TOKEN` secret.

Add the same public VAPID key as `VAPID_PUBLIC_KEY` in Vercel for Preview and Production, then redeploy. After setting the GitHub values, run **Actions → Deploy push notification function → Run workflow** once; it copies the server-only keys into Supabase Function Secrets and deploys the dispatcher.

In Supabase **Database → Vault**, add these named secrets:

Run the following in Supabase **SQL Editor**, replacing the placeholders with your own values (never put the cron secret in Git):

```sql
select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co', 'push_project_url');
select vault.create_secret('PASTE_THE_SAME_PUSH_CRON_SECRET_AS_GITHUB', 'push_cron_secret');
```

The first value is your Supabase project URL, not the Vercel URL. The second must exactly match the GitHub Actions `PUSH_CRON_SECRET` secret.

Migration `20261223000700_schedule_push_dispatch.sql` schedules the Supabase cron job to call the Edge Function every minute. This runs inside Supabase rather than a recurring GitHub runner. Each person can set when their tomorrow-morning prompt and bedtime reflection appear; defaults are 6 PM and noon in their IANA time zone. Responses are released at the recipient’s separately configured morning or bedtime. All scheduled delivery uses IANA time zones and handles daylight-saving transitions. Push delivery still depends on device permission and the browser/OS being able to receive Web Push; the in-app inbox remains the fallback.

## Implementation status

Implemented: magic-link/OTP account flow, profile onboarding, friend-code pairing/unlinking, saved status and recurring schedules, directed quests, PWA shell, and push-notification infrastructure.

Still to implement:

- Character customization beyond the selected cat/corgi species and pose.
- Archive browsing for worlds and memories after unlinking.
- End-to-end tests across two accounts and different time zones/devices.

Polls, scheduled Little Moments, a pair-specific shared prompt catalog, profile settings, and the shared activity streak are backed by Supabase. The prompt catalog starts with six Little Worlds prompts and supports additional morning or bedtime prompts shared only within the active world. New entries are eligible for future scheduled prompts. Prompt appearance times are configurable per person (defaults: 6 PM for tomorrow morning, noon for bedtime); response delivery times are configured separately by the recipient. A streak day is based on a completed quest, a poll completed by both people, or a delivered Little Moment; days are grouped in UTC so both people see the same streak.

Home day/night labels use each participant’s local clock: daytime is 6:00 AM through 5:59 PM, not calculated sunrise or sunset. The partner status detail shows their current local time, repeating routine blocks, Wake up, and Bedtime. Each person can configure up to twelve repeating status blocks.

The original logo art is preserved in `assets/logos/`; optimized derivatives are used by the app shell.