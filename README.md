# SamayDost — World Clock & Meeting Planner

“Duniya ka time, ek nazar mein.” A premium, mobile-first world clock built with plain HTML/CSS/vanilla JS.

**Live:** https://siddhesh3586.github.io/world-clock/

## Features
- Live analog + digital clocks for 25 cities (add/remove/pin, saved in localStorage)
- Day/night card themes, phase labels (Subah/Dopahar/Shaam/Raat), working-hours badges
- 24-hour time scrubber with quick presets + live mode
- Meeting planner: pick a time in any selected city's timezone, see it everywhere with 🟢/🟡/🔴 suitability
- “Sabke liye best time dhundo” — scans the next 24 hours and ranks the best meeting slots
- 12/24-hour toggle, sorting (my order / by time / by name), copyable time summary
- Real IANA timezone data (incl. daylight saving) from the browser's built-in `Intl` API — no server, no fake live-data claims

## Run locally
Open `index.html` in any browser. No build step, no dependencies.
