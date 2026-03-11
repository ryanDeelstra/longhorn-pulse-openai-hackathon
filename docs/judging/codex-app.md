# Codex App

## Core claim

Codex was used as the implementation partner, not just a chat assistant.

## Where Codex mattered

- Product direction was narrowed from a campus super-app into a route-specific UT tool.
- Public research was folded into the import strategy and product constraints.
- The React/Vite app was refactored into a two-mode product with a real data model.
- A local OCR endpoint, campus data generator, WebGL map view, and test suite were shipped directly in the repo.

## Concrete implementation evidence

- `scripts/generate-campus-data.mjs` vendors UT campus geometry locally
- `vite.config.ts` exposes the OCR import endpoint backed by OpenAI vision
- `src/components/CampusMap.tsx` renders the minimal 3D route scene
- `src/utils/schedule.ts` normalizes imports and drives both `Week` and `Live Now`
- `npm test`, `npm run lint`, and `npm run build` were used to verify the result

## Judging angle

This project is not just “made with AI.” The repo shows Codex handling planning, data generation, implementation, refactor, testing, and verification inside the working codebase.
