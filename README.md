# Our Story Timeline

A React and Vite project for an interactive relationship timeline.

## Shared online data and media

The site uses Firebase Realtime Database to share its timeline, photos, and videos across visitors. Media is stored inline with the shared timeline, so it counts toward Realtime Database quotas. Without Firebase configuration, the site uses this browser's local storage only.

Music files are uploaded to Firebase Storage and the shared playlist is listed in Realtime Database when Firebase Storage is configured. A local IndexedDB copy remains available on the device that added each song. Without the Storage bucket setting, music stays local and will not sync across devices.

This project is configured for public editing: anyone can change or remove shared timeline content and upload media. The Storage rules allow public reads and writes for audio files up to 50 MB to match the app's current no-login model. Public uploads can consume paid Storage and download usage, so review Firebase usage and billing limits.

1. Register a Firebase Web app, create a Realtime Database, and create a Cloud Storage bucket in the same project. Firebase Storage currently requires the Blaze pay-as-you-go plan; usage may incur charges.
2. Publish the rules from `database.rules.json` in the Realtime Database **Rules** tab, and publish `storage.rules` in the Cloud Storage **Rules** tab.
3. Copy `.env.example` to `.env.local` for local development and fill in the Web app config, Realtime Database URL, and exact Storage bucket name from Firebase.
4. In GitHub, open **Settings → Secrets and variables → Actions** and add the seven `VITE_FIREBASE_*` values from `.env.example` as repository secrets. Push to `main` to deploy with shared syncing enabled.

On the first visit after Firebase is configured, the visitor's existing browser timeline seeds the shared database if it is empty. Open the deployed site first from the browser that has the timeline and photos you want to migrate. Photos are compressed in the browser. Videos are embedded in the database payload and remain subject to the 25 MB per-video limit and free-plan quotas.
