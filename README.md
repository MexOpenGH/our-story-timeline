# Our Story Timeline

A React and Vite project for an interactive relationship timeline.

## Shared online data and media

The site uses Firebase Realtime Database to share its timeline, photos, and videos across visitors. Media is stored inline with the shared timeline, so it counts toward Realtime Database quotas. Without Firebase configuration, the site uses this browser's local storage only.

Music files are stored inline in Firebase Realtime Database as chunked data URLs, alongside their shared playlist metadata. Files up to 24 MB can be uploaded; audio is split into 512 KB strings to stay below Realtime Database's per-string and per-write limits. A local IndexedDB copy remains available on the device that added each song. Playback downloads the selected song from Realtime Database, so review database storage and download usage.

This project is configured for public editing: anyone can change or remove shared timeline content and upload media. The Realtime Database rules allow public reads and writes for shared music to match the app's current no-login model. Public uploads and playback consume Realtime Database storage and download quotas.

1. Register a Firebase Web app and create a Realtime Database in the same project.
2. Publish the rules from `database.rules.json` in the Realtime Database **Rules** tab.
3. Copy `.env.example` to `.env.local` for local development and fill in the Web app config and Realtime Database URL.
4. In GitHub, open **Settings → Secrets and variables → Actions** and add the six `VITE_FIREBASE_*` values from `.env.example` as repository secrets. Push to `main` to deploy with shared syncing enabled.

On the first visit after Firebase is configured, the visitor's existing browser timeline seeds the shared database if it is empty. Open the deployed site first from the browser that has the timeline and photos you want to migrate. Photos are compressed in the browser. Videos are embedded in the database payload and remain subject to the 25 MB per-video limit and free-plan quotas.
