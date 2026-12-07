# Integration Notes

Extract this archive into the root of your `axion_labs` repository (overwriting the matching files).

## Included files
1. `app/gallery/submit/page.tsx` — Gates gallery submissions to signed-in users, adds `await connection()`, and wraps `<Headers />` in `<Suspense>`.
2. `app/admin/AdminDashboard.tsx` — Adds gallery image thumbnails, an interactive `Inspect` preview panel (`SubmissionViewer` for images + 3D models), and one-click `Publish` / `Reject` / `Feature` buttons.
3. `app/api/challenges/[slug]/start/route.ts` — Blocks unauthenticated users (`401`) from starting challenges.
4. `app/components/challenges/ChallengeAttempt.tsx` — Replaces the guest display name form with a sign-in gate.
5. `app/challenges/page.tsx` — Updates challenge intro copy to reflect sign-in requirement.
6. `app/components/TeamSection.tsx` — New 4-member About/Team section (2 Co-Founders, 1 Product Manager, 1 Software Developer) with placeholder avatars, bios, and a "More info" modal.
7. `app/components/CTA.tsx` — Removes `id="about"` so `#about` links scroll directly to `TeamSection`.

## One manual step (`app/page.tsx`)
Import and render `<TeamSection />` right above `<CTA />` in `app/page.tsx`:

```tsx
import TeamSection from "./components/TeamSection";
```

```tsx
<TeamSection />
<CTA />
```
