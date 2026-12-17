# taller-referrals-hub

Portal for Taller talents to track their referrals, admission and Echo roles.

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
| `GOOGLE_SHEET_ID`    | No                | Referrals sheet id. Defaults to `1YhFtYgnGnQjwZQHxCkEeMKrIyiGIFt97bQh8IaADo8k`.              |
| `GOOGLE_SHEET_TAB`   | No                | Tab the form writes to. Defaults to `Control New Referrals (Form)`.                         |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | In production | Service account email (see [Referrals Google Sheet](#referrals-google-sheet)). Required in production: without it the page shows an error (mock data only in demo mode or local development). |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | In production | The service account's `private_key`. Pasting it with literal `\n` sequences (as in the JSON file) works. |
| `ECHO_API_URL`       | In production     | Base URL of Echo's API (see [Echo roles](#echo-roles)).                                   |
| `ECHO_API_TOKEN`     | In production     | Echo API token, sent as `Authorization: Bearer …`. Never logged.                             |
| `PSA_API_URL`        | In production     | Base URL of Taller PSA's API, for the Talents Database (see [Admission](#admission)).        |
| `PSA_API_TOKEN`      | In production     | Taller PSA API token, sent as `Authorization: Bearer …`. Never logged.                       |
| `ANTHROPIC_API_KEY`  | In production     | Anthropic API key, for the per-role match and Best fit (see [Per-role match and Best fit](#per-role-match-and-best-fit)). Never logged. |
| `ANTHROPIC_MODEL`    | No                | Claude model for the match. Defaults to `claude-sonnet-5-5`.                                 |
| `KV_REST_API_URL`    | No                | Upstash Redis REST URL for the match cache. Without it (or the token) the cache is in memory. |
| `KV_REST_API_TOKEN`  | No                | Upstash Redis REST token. Never logged.                                                      |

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

## Referrals Google Sheet

Referrals come from the Google Form's response sheet, read on the server with a Google service account.
Columns are found by header text (`config/sheet.ts`), so columns can be added or reordered; only the ten listed
there are read, and the internal recruiter columns (Applicable?, Why they are not applicable?, Notas, counters) never are.
Reads are cached for up to 5 minutes, so new submissions show up within 5 minutes without a redeploy.

With `DEMO_MODE=true` the app reads the mock sheet in `mock/referral-sheet.ts` (sample referrers Ana, Bruno and Carla).
Without the service account env vars it also uses the mock in local development (`npm run dev`), but **never in
production**: there, missing credentials are a configuration error, so the page shows its friendly error and the
server log names the missing env vars. Fake data never reaches real users. The rule lives in `lib/data-mode.ts`.

1. In [Google Cloud Console](https://console.cloud.google.com/) (the OAuth client's project is fine) open
   **APIs & Services → Library**, search **Google Sheets API** and click **Enable**.
2. Go to **IAM & Admin → Service Accounts → Create service account**. Name it (e.g. `referrals-hub-reader`); it needs no roles.
3. Open the service account → **Keys → Add key → Create new key → JSON**. A JSON file downloads; keep it private.
4. Open the referrals sheet → **Share**, paste the service account email (`…@….iam.gserviceaccount.com`) and give it **Viewer** access.
5. Set the env vars (locally in `.env.local`, on Vercel in **Settings → Environment Variables**):
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` = the JSON's `client_email`
   - `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` = the JSON's `private_key` as is, from `-----BEGIN PRIVATE KEY-----`
     to `-----END PRIVATE KEY-----\n` (in `.env.local`, wrap it in double quotes)
   - `GOOGLE_SHEET_ID` / `GOOGLE_SHEET_TAB` only if they differ from the defaults

If the sheet can't be read (wrong key, sheet not shared, a required column renamed), the page shows a friendly error
and the server log (on Vercel: **Logs**) says why.

## Echo roles

'Referred for' shows the position the referrer chose in the form, or 'Not specified' when it was left blank.

The 'Selection Processes' column lists every role pipeline the candidate is in, or was in, in Echo, Taller's ATS. Each entry
is its own small light-grey card: the role in bold; the stage exactly as Echo names it; then, on one line, a pill with
the position's own status in Echo ('Open', 'On hold' or 'Role closed') and Echo's rating of the candidate for that
role as 1–5 stars with Echo's label (e.g. '4 – Very good'), or '—' when Echo has no rating for that pipeline. Echo
leaves candidates frozen in the last stage of a Filled or Closed position, so those cards are greyed out with a
'Role closed' pill; an On hold position stays active with an amber 'On hold' pill. With several processes in the same role, the most recent one counts. Entries go
Open, then On hold, then Filled/Closed, most recent first within each group; the first 3 show inline and '+N more'
reveals the rest in place (`config/echo.ts`, also the texts; derivation in `lib/echo-stage.ts`).

The candidate is looked up by email, then LinkedIn URL, then name (lowercase, no accents, spaces collapsed); the
first match wins (`lib/candidate-match.ts`). Not found in Echo: 'Received – pending review'. Echo down or answering
an error: that row shows 'Stage unavailable', the rest of the page still loads and the server log says why (never
with the token). Echo is asked on every page load, at most 5 lookups at a time, and its answers are reused for at
most 2 minutes, so a change in Echo shows up within 2 minutes. Only the role, stage, position status and rating reach
the browser: process sources, dates and ids stay on the server.

All Echo access goes through the adapter in `lib/echo.ts` (find a candidate, list their processes, list open roles,
read any role by id). Echo's API is not documented yet: its paths and field names are all in `httpEchoClient`, to
adjust once confirmed. Fields to confirm for this column:

| Field (assumed)                   | Meaning                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| process `role_id`                 | The role (pipeline) the process belongs to.                                          |
| process `role_status`, role `status` | The position's status: `open`, `on_hold` (or 'On hold'), `filled`, `closed`. Anything else counts as closed and logs a warning. |
| process `rating`                  | Echo's 1–5 rating for that pipeline; empty or out of range shows '—'.                |
| `GET /roles/{id}`                 | Any role by id, whatever its status (404 means no such role).                       |

- Set `ECHO_API_URL` and `ECHO_API_TOKEN` (locally in `.env.local`, on Vercel in **Settings → Environment Variables**).
- With `DEMO_MODE=true`, or in local development without those vars, the app uses the mock Echo in `mock/echo.ts`.
  The sample referrals then show every case: Sofía Herrera and Camila Torres are not in Echo ('Received – pending
  review'); Lucía Fernández (with Echo's rating) and Andrés Castillo (without) have one open pipeline; Diego Silva has
  5 pipelines (Open, On hold, Filled and two Closed, so '+2 more'); Mateo Gómez has a Filled position frozen at
  'Rejected by Client'; Javier Ruiz's only position is Closed and his 'Referred for' is 'Not specified'; Valentina
  Rojas has an On hold position and a Closed one.
  As with the sheet, **never in production**: there, missing vars make every row show 'Stage unavailable' and the
  server log names the missing vars.

## Admission

The 'Admission to the Program' column says whether a referral counts for the Referrals Program: **Accepted**, or **Not accepted**
with the first reason that applies in 'Reason', checking in this order (`lib/admission.ts`, texts in `config/admission.ts`):

1. **Already worked at Taller** – the candidate is a current or former talent in Taller PSA's Talents Database.
2. **Lives outside Latin America** – 'Your Referral's Current Country of Residence' is not in the Latin America &
   Caribbean list in `config/latin-america.ts`. Countries are compared lowercase, without accents and trimmed, and the
   list includes Spanish and Portuguese spellings (Brasil, República Dominicana…); add other spellings there. A blank
   country is not rejected.
3. **Already referred by another Taller talent** – the same candidate was submitted earlier by a different referrer.
   Only the earliest Timestamp is eligible; a referrer submitting the same person twice is not rejected by this rule.
4. **Already in Taller's candidate database** – the candidate has an Echo process created before the referral whose
   source is one of the Taller sources in `tallerSources` (`config/admission.ts`, starting with 'Taller Recruitment').
   'Taller Referral' processes never reject.

The same candidate means the same email, LinkedIn URL or name (lowercase, no accents, spaces collapsed), as in Echo
(`lib/candidate-match.ts`). The rules run on the server; the browser only gets each referral's Admission and Reason.
If Taller PSA or Echo can't be reached, the affected referrals show **Pending check** (unless an earlier rule already
rejects them), the rest of the page still loads and the server log says why (never with the token).

All Taller PSA access goes through the adapter in `lib/psa.ts`. Its API is not documented yet: the path and field
names are in `httpPsaClient`, to adjust once confirmed.

- Set `PSA_API_URL` and `PSA_API_TOKEN` (locally in `.env.local`, on Vercel in **Settings → Environment Variables**).
- With `DEMO_MODE=true`, or in local development without those vars, the app uses the mock Talents Database in
  `mock/psa.ts`. The sample referrals then show one rejection per rule (Camila Torres, Javier Ruiz, Bruno's Diego
  Silva, Mateo Gómez), Valentina Rojas accepted despite an earlier 'Taller Referral' process, and the rest accepted.
  As with Echo, **never in production**: there, missing vars make every row show 'Pending check'.

## Per-role match and Best fit

The table's columns are Candidate, Referred for, Selection Processes, Best fit, Admission to the Program and
Reason (admins see Referrer right after Candidate); headers and order live in `config/table.ts`. The submitted date
and the country show in small grey text under the candidate's name, each on its own line. Candidate rows are
separated by a strong divider with soft zebra and a very subtle grey hover (see [Look and feel](#look-and-feel)). If the table is wider than the screen it scrolls
sideways with the Candidate column kept in view and a fade on the right edge while there is more to see (the fade
uses CSS scroll-driven animations, so browsers without them just show no fade). On phones each referral is a card with
the same labels. Under the table: 'We usually move forward with candidates rated 3 or higher.'

Matches use Echo's 1–5 scale and labels (1 Poor, 2 Fair, 3 Good, 4 Very good, 5 Excellent), only for **Accepted**
referrals:

- **Selection Processes:** each pipeline shows Echo's own rating when it has one. Otherwise Claude (through the Anthropic API)
  scores the candidate against that role's job description and requirements, shown with the same stars and label
  and a one-line reason on hover (tap on mobile). Admins also see a small 'Echo' or 'Estimated' next to each score.
- **Best fit:** among the roles **Open** in Echo right now, the one the candidate fits best, with its stars and
  label, a 'Best match' tag and 'Already in this process' (the candidate has a pipeline for it) or 'Not applied yet'.
  Echo's own rating for a pipeline always wins over the computed score, here too. Equal scores go to the
  higher-priority role (`rolePriorities`), then to a role the candidate is already in. With no open roles in Echo it
  shows 'No open roles'; On hold, Filled and Closed roles are never chosen.

Not accepted and Pending check referrals are never sent to Claude: their computed matches and Best fit show '—'
(Echo's own ratings still show).

Each Accepted candidate costs one Claude call, asking about every open role plus every pipeline role without Echo's
rating (read through the Echo adapter). Inputs: the CV text, the LinkedIn URL (passed as is, never scraped), primary
skill and the position referred for. The answer must give exactly one integer score 1–5 and a reason for each role
asked about and name no other; otherwise it is retried once, then the row shows 'Not available'. The table renders
first; matches stream in per row, at most 3 Claude calls at a time (`config/suggestion.ts`, also the labels and
texts). Only role names, scores, labels, tags and the one-line reasons reach the browser: the CV text, prompt and
the rest of the model output stay on the server (`lib/suggestion.ts`).

Results are cached until the inputs change: CV file and its modified time, LinkedIn URL, primary skill, position,
the open roles and the candidate's pipeline roles without Echo's rating (Echo's ratings themselves are applied on
every load). On Vercel, add an Upstash Redis store (Vercel Marketplace → **Upstash for Redis**, which sets
`KV_REST_API_URL` and `KV_REST_API_TOKEN`) so the cache is shared across instances; without it the cache is in memory.

- Set `ANTHROPIC_API_KEY` (and `ANTHROPIC_MODEL` to use another model than `claude-sonnet-5-5`).
- **CV:** read on the server from Drive (PDF, DOCX or Google Doc) with the same service account as the sheet.
  In Google Cloud enable the **Google Drive API** (as in step 1 of [Referrals Google Sheet](#referrals-google-sheet)),
  then share the Google Form's CV upload folder (in the form owner's Drive, usually
  `<form name> (File responses)`) with the service account email as **Viewer**. If a CV can't be read, the matches use the
  other inputs and their reasons say the CV could not be read.
- With `DEMO_MODE=true`, or in local development without the key, a deterministic mock (word overlap, `mock/cv.ts` for
  CVs) gives stable scores. The sample referrals then show: Lucía Fernández's Best fit is the role she is already in,
  with Echo's rating; Andrés Castillo's is his own role, computed; Sofía Herrera's is a role she has not applied to
  ('Not applied yet'); Diego Silva has computed and Echo-rated matches side by side; Not accepted referrals (e.g.
  Javier Ruiz) show '—'. **Never in production**: there, a missing key makes the rows show 'Not available'.

## Look and feel

The app follows Taller's referrals promo video. Brand tokens (red `#ff4040`, gold `#f5a623` for stars, the `#f2f2f2`
table header, the deep card shadow) live in `@theme` in `app/globals.css`, which also holds the page background and the
entrance animation.

- **Background (every page, sign-in included):** near-black with a large soft red glow, a dotted texture (1.5px dots
  on a 44px grid) and a light vignette. CSS only, on a fixed layer, so it doesn't move on scroll. The glow sits low so
  the red kicker and grey texts at the top stay readable on near-black.
- **Header:** a chain-link logo (inline SVG, decorative) next to 'Taller Referrals Hub' in Fredoka. The page heading is
  a red uppercase kicker, a big title and a subtitle; their texts, for referrers and admins, are in `config/page.ts`.
- **Table:** one big white card (28px radius, deep shadow) with a light grey uppercase header row. Each candidate has a
  round initials avatar whose pastel tint comes from a stable hash of the name, computed on the server
  (`lib/avatar.ts`), then the name in dark ink (underlined when it links to LinkedIn) with the date and the country on
  their own lines under it. Row hover is a 3% grey tint (the sticky Candidate cell follows it); nothing looks
  selected. On phones each referral is a white card with the same styles.
- **Active selection process:** a process is active when its position is Open or On hold and the candidate's Echo
  stage is not a final one (`finalStages` in `config/echo.ts`, matched case-insensitively; worked out on the server in
  `lib/active-process.ts`). Active cards are white with a 3px red left border and a red 'Active' pill, and come first
  in the list, so they are never hidden behind '+N more'. The other cards stay soft grey, closed ones greyed out.
- **Scale:** radii are 28px for cards (`rounded-card`), 16px for inner cards and boxes, and full for pills; one pill
  size for every tag and badge; type steps from the 56px title and 20px names to `text-sm` body and `text-xs` labels.
- **Pills and buttons:** soft filled pills (Accepted green, Not accepted red, Pending check grey, Open blue, On hold
  amber, Role closed grey); 'Best match' and the main buttons are `#ff4040` pills with semibold white text. That
  pairing is about 3.5:1, kept on purpose for the brand; every other text meets WCAG AA. The threshold note sits in a
  soft red box under the table.
- **Motion:** rows and cards fade and slide up over 200ms, staggered by a delay set on the server. Content that
  streams in later doesn't replay it, and with `prefers-reduced-motion: reduce` there is no animation.
- **Focus:** a red outline that shows on the dark background and inside the white cards.

## Deploy on Vercel

1. Import the GitHub repository in Vercel (framework preset: Next.js; no other settings needed).
2. In **Settings → Environment Variables** add `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`,
   `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`, `ECHO_API_URL`, `ECHO_API_TOKEN`,
   `PSA_API_URL`, `PSA_API_TOKEN` and `ANTHROPIC_API_KEY` (plus `KV_REST_API_URL` / `KV_REST_API_TOKEN` if you use Redis).
   Leave `DEMO_MODE` unset for production (set it only on a demo/preview deployment if you want the demo sign-in there).
3. Deploy, then add `https://<your-vercel-domain>/api/auth/callback/google` to the Google OAuth client's authorized redirect URIs.
