# Execution

## Core claim

The build is narrow, tested, and demo-ready.

## Reliability evidence

- Production build passes
- ESLint passes
- Vitest passes with coverage on onboarding state, live route logic, and week/day switching
- Import failures return readable UI messages instead of crashing the app
- Unknown building matches degrade gracefully: the schedule still imports and the warning is surfaced

## Scope discipline

- Only two views ship: `Week` and `Live Now`
- The app is route-specific only
- Real MyUT auth is not faked as implemented; it is presented as the intended shell
- Demo mode exists so the product can still be shown without environment setup

## Known tradeoffs

- Screenshot OCR requires `OPENAI_API_KEY`
- The route lines are stylized orthogonal paths, not true pedestrian navigation
- The current production bundle is large because the map stack and campus building metadata are both local
