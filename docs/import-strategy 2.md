# Import Strategy

## Goal

Make schedule import require only button clicks, with no manual typing inside the app.

## Research Summary

### Official UT sources

- MyUT is the official UT Austin portal and app for viewing a student's class schedule.
- MyUT also already surfaces campus map information.
- I did not find public documentation for an official MyUT schedule export API or supported developer integration.

### Related sources

- Canvas provides an official iCal feed, but it contains Canvas calendar items such as events and assignments, not a reliable source of in-person class meeting locations.
- Google Calendar offers a standard OAuth flow and is easy to integrate technically, but it only works if the student's class schedule is already in Google Calendar.

### Student signal

- UT students still complain about manually adding their schedules to personal calendars.
- Students also rely heavily on browser tooling such as UT Registration Plus for schedule visualization.

## Recommendation

### Best final user experience

Use a browser extension or bookmarklet on the authenticated MyUT or UT page:

1. Student clicks `Import from MyUT`.
2. Student logs into MyUT if needed.
3. Student clicks `Send schedule to Longhorn Pulse`.
4. The extension reads the visible schedule page and opens the app with parsed schedule data.

This is the closest option to true button-only import.

## Hackathon recommendation

For the hackathon, the best realistic path is:

1. Student taps `Continue with UT EID`.
2. Student approves Duo.
3. The app imports schedule data from the authenticated UT context.
4. The app opens directly into the next-class route view.

This is the best user experience, but it is not currently supported through a documented public MyUT API.

## Current implementation status

- The UI now presents the intended UT EID and Duo import flow as the primary experience.
- The current hackathon implementation simulates that flow with a seeded schedule.
- Text-based file import still works as a fallback for testing.
- Image and PDF import still require an OCR step.

## What Not To Use As Primary Import

### Direct MyUT login inside the app

Not recommended for the hackathon. Without a documented API, this would likely require brittle scraping or unsafe credential handling.

### Canvas calendar feed

Not recommended as the main import source because route tracking depends on class meeting times and building locations, which Canvas calendar data does not reliably provide.

### Google Calendar as the only path

Not recommended as the main import source because many students do not already keep their UT class schedule there.

## Product Decision

Primary scope:

- Build a route-tracking app for getting between classes.
- Make screenshot or PDF import the first shipping flow.
- Treat browser-extension import as the stretch goal for the cleanest demo.
