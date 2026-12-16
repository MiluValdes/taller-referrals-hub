# taller-referrals-hub

Portal for Taller talents to track their referrals, admission and Echo stage.

Built with Next.js (App Router) + TypeScript + Tailwind, signs in with Google through Auth.js, deploys on Vercel.

## Local setup

Requires Node.js 20+.

```bash
npm install
cp .env.example .env.local   # then fill in the values (see below)
npm run dev                  # http://localhost:3000
```

With `DEMO_MODE=true` you can try the app without Google credentials: open
http://localhost:3000/demo-sign-in and pick one of the sample referrers or the sample admin
(`mock/users.ts`). You still need an `AUTH_SECRET`.

Scripts:

| Script              | What it does              |
| ------------------- | ------------------------- |
| `npm run dev`       | Development server        |
| `npm run build`     | Production build          |
| `npm run lint`      | ESLint                    |
| `npm run typecheck` | TypeScript (`tsc`)        |
| `npm test`          | Unit tests (Vitest)       |

## Environment variables

| Variable             | Required          | Description                                                                                 |
| -------------------- | ----------------- | ------------------------------------------------------------------------------------------- |
| `AUTH_SECRET`        | Yes               | Secret that signs the session cookie. Generate one with `npx auth secret`.                  |
| `AUTH_GOOGLE_ID`     | For Google login  | OAuth client ID from Google Cloud (see below).                                              |
| `AUTH_GOOGLE_SECRET` | For Google login  | OAuth client secret from Google Cloud.                                                      |
| `DEMO_MODE`          | No                | `true` enables the demo sign-in at `/demo-sign-in`. Unset, that route answers 404. **Never set it in production.** |
| `AUTH_TRUST_HOST`    | Only outside Vercel | `true` lets Auth.js trust the request's host when running `npm start` locally (otherwise it fails with `UntrustedHost`). Not needed on Vercel or with `npm run dev`. |

## Google OAuth client

1. In [Google Cloud Console](https://console.cloud.google.com/) open **APIs & Services → OAuth consent screen** and configure it (an *Internal* app in the Taller Workspace is enough).
2. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
3. Add the **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google` (local)
   - `https://<your-vercel-domain>/api/auth/callback/google` (each deployed domain)
4. Copy the client ID and secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

Only verified Google emails ending in `@tallertechnologies.net` or `@tallertechnologies.com` can sign in
(checked on the server; see `config/access.ts`). Anyone else sees a friendly message and gets no session.

## Admins (recruiters)

Admins are listed in `config/access.ts` (`adminEmails`). Emails are compared case-insensitively and trimmed.
Server code gets the signed-in user and whether they are an admin with `requireUser()` from `lib/session.ts`.

## Deploy on Vercel

1. Import the GitHub repository in Vercel (framework preset: Next.js; no other settings needed).
2. In **Settings → Environment Variables** add `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
   Leave `DEMO_MODE` unset for production (set it only on a demo/preview deployment if you want the demo sign-in there).
3. Deploy, then add `https://<your-vercel-domain>/api/auth/callback/google` to the Google OAuth client's authorized redirect URIs.
