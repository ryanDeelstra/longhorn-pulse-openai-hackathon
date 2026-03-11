# Import Strategy

## Goal

Make the normal user flow button-only: authenticate, choose a screenshot, land on the map.

## Shipping v1

The current implementation uses a local OCR proxy:

1. Tap `Continue with UT EID`
2. Wait for the Duo-style shell to unlock import
3. Choose a MyUT screenshot or PDF from Photos or Files
4. The app sends the file to the local `/api/import-schedule` endpoint
5. OpenAI vision returns normalized class meetings
6. Longhorn Pulse resolves buildings, builds routes, and opens the planner

## Why this path won

- There is no documented public MyUT schedule API to build a real in-app sync against.
- Screenshot import keeps the UI simple enough for a hackathon demo.
- The import path works on a laptop and maps well to a phone camera-roll flow.
- HEIC is converted client-side so iPhone screenshots stay usable without manual conversion.

## Current reality

- UT EID and Duo are still a branded shell, not a live MyUT authentication flow.
- Screenshot/PDF import is real when `OPENAI_API_KEY` is configured locally.
- `Use Demo Schedule` remains as the no-key fallback.
- The developer override stays hidden behind a collapsed details panel.

## Stretch path after the hackathon

- Replace the branded auth shell with a browser extension or bookmarklet that reads the authenticated MyUT schedule page.
- Remove the need for screenshots once a reliable import bridge exists.
