This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Screenshots of the signed-in pages

```bash
npm run screenshots
```

One command renders the real pages with made-up data and saves a PNG of every
view, so a visual pull request can show the same views before and after. Run it
on `main`, run it again on your branch, and compare the two folders.

What it does, in order:

1. Starts a throwaway local Convex backend (no Convex account needed) from a
   scratch copy of `convex/` and `lib/` outside the repository.
2. Sets fresh auth keys on it with `scripts/generate-auth-keys.mjs` and seeds a
   made-up school: 30 students in three classes, fees, receipts, a week of
   attendance, assessments and marks, invites, audit rows, and an admin, a
   teacher and a student account with a random password.
3. Builds the app against that backend and serves it on port 3100.
4. Signs in as each role, and as a deactivated account, with Playwright and
   saves every view named in `scripts/screenshots/views.mjs` at 375x812 and
   1280x800, opened dialogs and student-page tabs included, plus the sign-in
   and invite pages with no session and the receipt under print media.
5. Stops the backend and the server.

Pictures go to `~/sis-v2-screenshots/<branch>-<commit>/<theme>/`, with a
`manifest.json` and one contact sheet per width (`contact-sheet@375.png`,
`contact-sheet@1280.png`). They are never written inside the repository and are
not committed baselines.

| Option | Meaning |
|---|---|
| `--theme light\|dark` | Colour scheme to emulate (default `light`); each theme gets its own folder |
| `--label <name>` | Run folder name instead of `<branch>-<commit>` |
| `--out <folder>` | Parent folder for runs; must be outside the repository |
| `--port <number>` | App port (default 3100); 3000 is refused |
| `--only a,b` | Shoot only these view names |
| `--skip-build` | Reuse the last build when the commit and backend address are unchanged |
| `--serve` | Seed and serve, then wait instead of shooting, so you can open the seeded app by hand; Ctrl-C stops it |

Pass options after `--`, for example `npm run screenshots -- --theme dark`.

Safety rules the harness enforces:

- The Convex CLI runs only in a scratch folder outside the repository, so it
  never sees this folder's `.env.local`, and the harness stops unless the
  backend it started is an anonymous local deployment on `127.0.0.1`.
- `next build` and `next start` do load this folder's `.env.local`, as always;
  the harness passes `NEXT_PUBLIC_CONVEX_URL` for the local backend explicitly,
  which takes precedence, so the app talks only to the local backend.
- Only files git tracks or would track in `convex/` and `lib/` are copied to
  the scratch folder; ignored local files stay where they are. The scratch
  folder is deleted when a run succeeds or is stopped, and kept after a
  failure for its logs.
- The seed functions (`convex/harnessSeed.ts`) deploy with the app, so each one
  refuses to run unless the backend is local and the harness's own opt-in
  variable is set on it. They cannot seed a cloud deployment.
- It builds into `.next`, which a running `npm run dev` (which uses
  `.next/dev`) does not share. Run `npm run build` again before `npm start` if
  you use a production build locally, because the harness's build points at the
  local backend.

To add a view, add an entry to `scripts/screenshots/views.mjs`. First-time
setup needs the browser once: `npx playwright install chromium`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
