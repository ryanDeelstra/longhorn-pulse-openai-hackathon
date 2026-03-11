# Product Brief

## Working title

Longhorn Pulse

## Problem

UT Austin students know their class times, but they do not have a fast, visual way to understand how they need to move across campus between those classes.

## Product

Longhorn Pulse is a route-specific planner for one campus job only: get from class to class.

It ships with two views:

- `Week`: Monday-Friday schedule, building pins, and route legs for the selected day
- `Live Now`: the next-class view that updates based on the current date and time

## Experience rules

- No campus super-app behavior
- No typing in the normal flow
- Black first, burnt orange second
- Phone-ready layout with Apple-like spacing and motion restraint
- Map is the hero surface, not a background decoration

## Implementation status

- Screenshot/PDF import is wired through a local OpenAI vision proxy
- UT EID + Duo is represented as the intended shell for import
- The map uses local UT campus geometry rendered in a minimal 3D MapLibre scene
- Routes are intentionally stylized right-angle walking paths between class buildings
- A demo schedule remains available when OCR is not configured

## Known boundaries

- v1 does not do real MyUT auth or live GPS positioning
- v1 stays focused on class routes only
