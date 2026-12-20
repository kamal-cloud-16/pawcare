# PawCare

A mobile-first web app for dog and cat owners: pet profiles, service booking, health records, smart reminders, a meal planner, an emergency vet finder and a medicine shop with cart, checkout and auto-refill.

Built with plain HTML, CSS and JavaScript (ES modules). No build step and no dependencies.

## Live demo

https://kamal-cloud-16.github.io/pawcare/

## Run it locally

The app uses ES modules and loads JSON files, so it must be served over HTTP. Opening `index.html` directly from disk will not work.

```bash
cd pawcare
python3 -m http.server 8000
```

Then open **http://localhost:8000** in your browser. For the mobile layout, use your browser's device toolbar (Chrome: F12 → toggle device toolbar).

VS Code alternative: install the **Live Server** extension, right-click `index.html` and choose **Open with Live Server**.

To test on your phone, use the same Wi-Fi and open `http://<your-computer-IP>:8000`. GPS and notifications only work on `localhost` or over HTTPS, so deploy it (below) to test those on a phone.

## Features

| Module | What it does |
|--------|--------------|
| Login / register | Accounts with salted SHA-256 password hashes; every user's data is stored separately |
| Pets | Add, edit and delete dogs and cats with a photo, breed, date of birth, weight and notes; switch the active pet from the header |
| Booking | Grooming, vet check-up, boarding (per night), walking, sitting and training; date and slot picker, reschedule, cancel, clash check |
| Health | Weight, vaccination, medication, symptom and vet-visit records; timeline with filters; weight trend chart; vaccine due date adds a reminder automatically |
| Reminders | One-time, daily and weekly; due and overdue states; mark done, pause or delete; in-app and browser notifications |
| Meal planner | Morning, afternoon and dinner plans for 5 goals per species, plus searchable safe and unsafe food lists |
| Emergency | GPS location → clinics sorted by distance, with Call (`tel:`) and Directions links; choose a city if location is denied; link to a live map search |
| Shop & cart | Categories, search and a "for my pet" filter; product details; quantities; free-delivery threshold; Rx flag and prescription check |
| Notifications | Reminders due, booking confirmed and alerts a day and an hour before, auto-refill due, order placed; per-category switches, test button, catch-up when the app reopens; works on Android Chrome and desktop, and on iPhone after Add to Home Screen |
| Install & offline | Installable app (PWA) with your logo as the icon; works offline after the first visit |
| Orders | Saved to an `orders` collection with the customer's name and email; optional auto-refill and next refill date; order history and reorder |

## Storing orders in Firebase Firestore (optional)

By default, orders go to a local `orders` collection in the browser. To use Firestore:

1. Create a Firebase project, add a **Web app** and enable **Cloud Firestore**.
2. Paste the web config into `FIREBASE_CONFIG` in [js/config.js](js/config.js).
3. For the demo, allow reads and writes on `orders` in your Firestore rules. Lock them down with Firebase Auth before any real use.

The checkout screen and the Orders page show which database is in use.

## Deploy

It's a static site, so any static host works: GitHub Pages (push and enable Pages), Netlify (drag the folder in), or Firebase Hosting (`firebase deploy`).

## Project structure

- `index.html`: the app shell
- `css/`: design tokens, base, layout, components and page styles
- `js/app.js`: the router
- `js/core/`: storage, auth, state, database and notifications
- `js/utils/`: helpers
- `js/components/`: shared UI
- `js/pages/`: one module per screen
- `data/`: seed data

## Prototype limitations

Login security, clinic listings, payments and pharmacy fulfilment are simulated. Clinic names and phone numbers in `data/clinics.json` are fictional placeholders. Meal and food guidance is general and not clinically reviewed. Production would need server-side authentication, a verified clinic directory, a payment gateway and a licensed pharmacy partner.
