# Longhorn Pulse

Longhorn Pulse is a route-first UT Austin class planner. Import a MyUT schedule screenshot or PDF, then use two focused views:

- `Week`: a Monday-Friday class planner with route legs and highlighted class buildings
- `Live Now`: a next-class navigator driven by the current time and day

## Run locally

1. Install dependencies:
   `npm install`
2. Add an OpenAI API key for screenshot import:
   `cp .env.example .env.local`
3. Start the app:
   `npm run dev`

If `OPENAI_API_KEY` is not configured, the app still runs and the `Use Demo Schedule` button remains available.

## Available scripts

- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm test`
- `npm run generate:campus`

## Notes

- Campus geometry is vendored locally from OpenStreetMap into `public/ut-campus-buildings.geojson`.
- Screenshot and PDF import are proxied through the local Vite server using OpenAI vision.
- The Duo and UT EID flow is a branded shell in v1, not a real MyUT authentication integration.
