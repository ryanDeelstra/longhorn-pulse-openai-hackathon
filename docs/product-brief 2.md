# Product Brief

## Working Title

Longhorn Pulse

## Problem

UT Austin students often know what classes they have, but they do not have a good visual system for planning the time between those classes.

## Core Idea

A student imports their class schedule and gets two route-first views:

- `Live Now`: points them toward the next class based on the current day and time.
- `Week`: shows the Monday-Friday route plan for any selected day.

## MVP Scope

- Button-first import shell centered on UT EID and Duo.
- Live route view driven by the current day and time.
- Monday-Friday planner with day switching.
- Campus map with route lines and class-building pins.
- Minimal manual override hidden from the main demo flow.

## Experience Goals

- Fast to understand.
- Useful within seconds.
- Visually striking enough to stand out in a hackathon demo.
- Extremely narrow scope: one job, getting between classes.
- Feel aligned with Apple-style simplicity and material depth.

## UT Austin Context

This project is specifically aimed at the friction of moving around a large campus between classes, meals, and study sessions.

## Import Direction

- Preferred long-term flow: sign in with UT EID, approve Duo, import schedule automatically.
- Current hackathon shell: simulate the UT EID import path and support text-based file fallback.
- Stretch flow: one-click import from MyUT through a browser extension or bookmarklet.
- Avoid making the app depend on students typing classes manually in the normal user flow.
