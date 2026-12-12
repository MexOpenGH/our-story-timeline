# Our Story Timeline

A React and Vite project for an interactive relationship timeline.

## Shared online data and media

The site uses Firebase Realtime Database on the no-cost Spark plan to share its timeline, photos, and videos across visitors. Media is stored inline with the shared timeline, so it counts toward Firebase's free storage and download quotas. When a quota is reached, Firebase may pause requests; this setup does not enable paid billing. Without Firebase configuration, the site uses this browser's local storage only.

Background music files and playlist settings are stored in this browser's IndexedDB. Music files do not sync across visitors; add the audio files again on other browsers or devices.

This project is configured for public editing: anyone can change or remove shared timeline content and upload media. Public uploads can exhaust the free quotas and make syncing temporarily unavailable.

1. Register a Firebase Web app and create a Realtime Database in the same project.
2. Publish the rules from `database.rules.json` in the Realtime Database **Rules** tab.
3. Copy `.env.example` to `.env.local` for local development and fill in the Web app config and Realtime Database URL.
4. In GitHub, open **Settings → Secrets and variables → Actions** and add the six `VITE_FIREBASE_*` values from `.env.example` as repository secrets. Push to `main` to deploy with shared syncing enabled.

On the first visit after Firebase is configured, the visitor's existing browser timeline seeds the shared database if it is empty. Open the deployed site first from the browser that has the timeline and photos you want to migrate. Photos are compressed in the browser. Videos are embedded in the database payload and remain subject to the 25 MB per-video limit and free-plan quotas.
