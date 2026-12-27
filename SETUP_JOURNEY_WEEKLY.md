# Zero to Hero Journey & Automated Weekly Challenges — Setup Guide

## 1. Extract the overlay into your `axion_labs` repo root
Unzip `axion-journey-weekly-challenges.zip` into the root of your `axion_labs` repository (replacing the updated files and adding the new ones).

## 2. Apply the database migration
```bash
npm run migrate:journey
```

## 3. Bulk-import all 39 SVG drawings to Cloudflare R2 + Neon Postgres
Place `3D_Practice_Drawings_SVG.zip` and `Section05_Fusion360_Drawings_SVG.zip` in a folder (e.g. `./drawings-zips`) and run:
```bash
# Optional dry-run check first:
npm run import:drawings -- --dir ./drawings-zips --dry-run

# Upload all 39 SVGs to R2 and seed all 39 rows into Postgres:
npm run import:drawings -- --dir ./drawings-zips
```
- All **17 "Zero to Hero" Journey levels** are immediately live at `/journey` with flexible watertight-STL validation, sequential level unlocks, and daily streaks.
- All **22 Weekly Challenge pool drawings** (14 Standard + 8 Standalone Difficult) are imported with `calibrated = false` and `isActive = false` so the auto-scheduler never picks an uncalibrated drawing.

## 4. Calibrate Weekly Challenges from Reference STLs
1. Open `/admin` → **Challenges**.
2. Click **Calibrate STL** on any `weekly_standard` or `weekly_difficult` drawing and select its reference `.stl` file.
3. The server computes `targetMassG` using `lib/challenges/stl-mass.ts` and sets `calibrated = true`.
4. Click **Rotate weekly now** (or wait for the Monday 00:00 WAT Vercel Cron) to activate this week's Standard + Standalone Difficult challenges!

## 5. Configure `CRON_SECRET` in Vercel
Add a `CRON_SECRET` environment variable in Vercel Project Settings so `/api/cron/rotate-weekly-challenges` (scheduled in `vercel.json` for `0 23 * * 0` UTC = Monday 00:00 WAT) runs automatically every week and releases accumulated weekly points onto the Global Leaderboard at the end of each month.

## 6. Verify locally
```bash
npm test
npm run lint
npm run build
```
