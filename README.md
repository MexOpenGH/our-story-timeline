# Our Story Timeline

A React and Vite project for an interactive relationship timeline.

## Shared online data and photos

The site can use Firebase Firestore and Cloud Storage so visitors see the same timeline and uploaded photos. Without Firebase configuration, it continues to use this browser's local storage only.

This project is configured for public editing: anyone can change or remove shared timeline content and upload media. Use this only if that is intended.

1. Create a Firebase project and register a Web app.
2. Create a Firestore database and a Storage bucket.
3. In the Firebase console, publish the rules from `firestore.rules` and `storage.rules`.
4. Copy `.env.example` to `.env.local` for local development and fill in the Web app config from Firebase Project settings.
5. In GitHub, open **Settings → Secrets and variables → Actions** and add the six `VITE_FIREBASE_*` values from `.env.example` as repository secrets. Push to `main` to deploy with shared storage enabled.

On the first visit after Firebase is configured, the visitor's existing browser timeline seeds the shared document if it does not exist. Open the deployed site first from the browser that has the timeline and photos you want to migrate.

Photo uploads are compressed in the browser and stored in Firebase Storage; the timeline stores their public download URLs in Firestore. Video uploads are limited to 25 MB. Public writes can be abused or exhaust Firebase quotas; review Firebase usage and billing limits.
