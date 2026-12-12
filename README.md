# Our Story Timeline

A React and Vite project for an interactive relationship timeline.

## Shared online data and media

The site uses Firebase Realtime Database to share its timeline, photos, and videos across visitors. Media is stored inline with the shared timeline, so it counts toward Realtime Database quotas. Visitors can read the public story without an account; editing is restricted to the verified admin account.

Music files are stored inline in Firebase Realtime Database as chunked data URLs, alongside their shared playlist metadata. Files up to 24 MB can be uploaded; audio is split into 512 KB strings to stay below Realtime Database's per-string and per-write limits. A local IndexedDB copy remains available on the device that added each song. Playback downloads the selected song from Realtime Database, so review database storage and download usage.

Firebase Authentication provides email/password sign-in and public account registration. New user accounts can view the story but cannot edit it. The admin email is reserved for the verified admin account; enter `admin` or the admin email to sign in. Admin-only controls include timeline editing, card customization, theme changes, and shared music management.

1. Register a Firebase Web app and create a Realtime Database in the same project.
2. Open **Authentication → Get started**, enable the **Email/Password** provider under **Sign-in method**, and add the GitHub Pages host to **Authorized domains** if it is not already listed. This initializes Firebase Authentication for the project.
3. Use the site's **Create account** form for the admin email, set a fresh password, and verify the email. The site signs out the unverified account; sign in after email verification to unlock admin controls.
4. Publish `database.rules.json` in the Realtime Database **Rules** tab. Public users can read the timeline and music; writes require the verified admin email.
5. Copy `.env.example` to `.env.local` for local development and fill in the Web app config and Realtime Database URL.
6. In GitHub, open **Settings → Secrets and variables → Actions** and add the six `VITE_FIREBASE_*` values from `.env.example` as repository secrets. Push to `main` to deploy with shared syncing enabled.

On the first visit after Firebase is configured, the visitor's existing browser timeline seeds the shared database if it is empty. Open the deployed site first from the browser that has the timeline and photos you want to migrate. Photos are compressed in the browser. Videos are embedded in the database payload and remain subject to the 25 MB per-video limit and free-plan quotas.
