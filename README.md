# ApnaPlatform

ApnaPlatform is a mock interview and group discussion app. Users sign up, create listed or unlisted rooms, and invite peers for live audio and video calls. The room directory shows seat availability as people join and leave.

[Open the live app](https://apnaplatform.onrender.com).

The demo runs on Render's free service, so its first request after inactivity can take longer while the server starts. The deployed service follows the `release-readiness` branch. Camera and microphone access require permission in your browser.

## Stack

- React 18, React Router, Bootstrap, and Vite
- Firebase Authentication and Realtime Database
- A Node.js service for scoped ZEGOCLOUD room tokens
- Browser WebRTC for local development with the Firebase Emulator Suite

## Local demo

Use Node.js 24.12 or newer and Java 17 or newer for the pinned Firebase CLI.

1. Run `npm ci`.
2. Create `.env.local` with `REACT_APP_USE_FIREBASE_EMULATORS=true`.
3. Start Firebase in one terminal.

   ```bash
   npx --yes firebase-tools@14.12.0 emulators:start --only auth,database --project demo-apnaplatform
   ```

4. Run `npm start` in another terminal and open [localhost](http://127.0.0.1:3000).

Sign up, create a room, and open its invite in a second browser profile on the same computer. Select **Open video call** and **Join video call**, and allow camera and microphone access. Local accounts and rooms are stored in the emulators. To use a ZEGOCLOUD token endpoint during development, set `REACT_APP_ZEGO_TOKEN_URL` and restart the app.

Run the app test suite with `npm test`.

## Deploy on a Node.js host

Use a Node.js 24.12+ service with an HTTPS URL. The production process serves the built website, handles direct links such as `/room/<code>`, and serves `/api/room-token` on the same origin.

1. Create a Firebase web app, enable Email/Password sign-in, and create a Realtime Database. Add the deployed hostname to Firebase Authentication's authorized domains. Apply [the database rules](./database.rules.json) in the Firebase Console or with `firebase deploy --only database --project <project-id>`. If the Firebase project serves other apps, merge the rules with the rules for their database paths before publishing.
2. Set the five Firebase `REACT_APP_*` values from [the example environment file](./.env.example) in the host's build environment. Set `REACT_APP_USE_FIREBASE_EMULATORS=false`.
3. Set `ZEGO_APP_ID`, `ZEGO_SERVER_SECRET`, and `APNA_WEB_ORIGINS` in the server environment. Use a new ZEGOCLOUD secret because an older version of this project exposed its secret in client code. Enable room privilege checks in ZEGOCLOUD for room-scoped tokens. Use the HTTPS app origin with no trailing slash for `APNA_WEB_ORIGINS`.
4. Set the build command to `npm ci --include=dev && npm run build` and the start command to `npm run start:production`. The server listens on the host's `PORT` and exposes `/healthz` for health checks.
5. Verify the hosted URL in two browser sessions. Sign up, create a room, open its invite directly in the other session, and join with camera and mic enabled. Confirm that leaving releases a seat in the directory.

The production build records its public Firebase API key and database URL for the token service, so the browser and server use the same Firebase project. ZEGOCLOUD's secret is read at server startup.

## Resume and interview notes

See the [interview guide](./INTERVIEW_GUIDE.md) for a resume bullet and a walkthrough of the architecture.
