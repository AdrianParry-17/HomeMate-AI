# ADR-010: Build the front end with Expo (React Native) and deploy its web export to Vercel

New in PA5 (supersedes ADR-008) · Date: 2026-12-16 · Deciders: Team T08 · Related: NFR-05, NFR-09, F08 (Won't), ADR-001, ADR-002

| ADR | ADR-010: Build the front end with Expo (React Native) and deploy its web export to Vercel |
|---|---|
| Status | accepted |
| Context | ADR-008 chose a React + Vite single-page app. During PA5 the front end was written with Expo because the team wants the same code to run on phones later, as crew leaders work on site. Several front-end branches existed (Vite and Expo); the team consolidated them into one Expo app before connecting it to Supabase (PR #26). The PA5 release is still the web app (NFR-05, NFR-09); native store apps remain out of scope (F08 Won't). |
| Decision | Expo SDK with React Native, Expo Router (file-based routes and route guards), NativeWind (Tailwind classes) and supabase-js. The web build is produced with `expo export --platform web` into `dist/` and deployed to Vercel from `main`, with a preview for every pull request. `src/homemate-ai-frontend/vercel.json` rewrites every path to `index.html` so reloading or opening a screen URL works. Public configuration comes from `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`; no secret is in the app. |
| Alternatives considered | (a) **Keep React + Vite (ADR-008):** a smaller web bundle, but a second code base would be needed for a phone app. <br>(b) **Next.js:** same reasons as in ADR-008. <br>(c) **Native-only app:** installation hurts crew-leader adoption, and F08 is Won't for the MVP. |
| Consequences | **+** One code base for web now and Android/iOS later. <br>**+** Hosting, previews and the security model are unchanged (Vercel static hosting; all rules enforced in the database, ADR-002). <br>**−** A larger first download than the planned Vite build (about 1.9 MB of JavaScript). <br>**−** React Native components instead of plain HTML: Recharts, TanStack Query and Zod from ADR-008 are not used; dashboard bars and validation are implemented in the app. <br>**−** The team had to learn Expo Router during PA5. |
