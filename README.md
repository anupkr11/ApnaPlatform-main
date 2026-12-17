# ApnaPlatform

### A place to practice interviews together.

ApnaPlatform brings peer mock interviews and group discussions into one workspace. Create a room, invite people from your engineering stream, and practice face to face with live audio and video. A shared room directory keeps seat availability up to date as participants come and go.

**[Open live demo →](https://apnaplatform-app.onrender.com)** · [Explore the code](https://github.com/anupkr11/ApnaPlatform-main) · [Technical walkthrough](./INTERVIEW_GUIDE.md)

**React · Firebase · Node.js · WebRTC · ZEGOCLOUD**

[![ApnaPlatform landing page with peer interview introduction and Get Started button](./docs/screenshots/landing.jpg)](https://apnaplatform-app.onrender.com)

The frontend is served through a static CDN, so the app opens directly without a server startup page. Both deployments follow `main`.

## A look inside

From creating an account to sharing a practice room, the core workflow stays in the browser. These screenshots show the deployed app; the room setup uses a sample practice session.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="./docs/screenshots/signup.jpg"><img src="./docs/screenshots/signup.jpg" alt="Signup form with name, email, password, and engineering stream" width="100%"></a>
      <br><strong>Choose your stream</strong><br>Create an account and select an engineering stream for your practice sessions.
    </td>
    <td width="50%" valign="top">
      <a href="./docs/screenshots/room-directory.jpg"><img src="./docs/screenshots/room-directory.jpg" alt="Room directory with stream filter, room code, and available seats" width="100%"></a>
      <br><strong>Find a practice room</strong><br>Browse listed rooms, filter by stream, or enter a shared room code.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="./docs/screenshots/create-room.jpg"><img src="./docs/screenshots/create-room.jpg" alt="Room creation form with a sample name, engineering stream, and unlisted visibility" width="100%"></a>
      <br><strong>Host your own session</strong><br>Set a room name, choose a stream, and decide whether to list it in the directory.
    </td>
    <td width="50%" valign="top">
      <a href="./docs/screenshots/room-invite.jpg"><img src="./docs/screenshots/room-invite.jpg" alt="Room details with shareable invite link, Copy link, and Open video call controls" width="100%"></a>
      <br><strong>Invite your peers</strong><br>Share the room link and open the video call from the room details screen.
    </td>
  </tr>
</table>

### Inside a video room

![Live video room with participant tile, microphone and camera toggles, screen sharing, leave, participant list, and chat controls](./docs/screenshots/video-room.jpg)

The call screen keeps the participant view and session controls together. Camera and microphone are switched off in this sample screenshot.

Select any screenshot to view it at full size. [Try the live workflow →](https://apnaplatform-app.onrender.com)

## Features

- Email/password signup and login with protected routes and a return to the original invite after signing in.
- Listed rooms with stream filters, plus unlisted rooms shared through an invite link or room code.
- Audio and video calls for up to four participants, with microphone and camera controls.
- Seat availability that updates as participants join, leave, or disconnect.
- Server-side video tokens tied to a signed-in user and the requested room.
- Local development with Firebase emulators and browser WebRTC.

## Try the app

1. Open the live demo, sign up, and select your engineering stream.
2. Create a room. Choose an unlisted room if you want to share it through a link rather than the directory.
3. Copy the invite link and send it to another participant. They need to sign in before joining.
4. Select **Open video call**, enter the call, and allow camera and microphone access to share audio and video.
5. Leave the call when finished. The occupied seat is released automatically.

An unlisted room is accessible to signed-in users who have its link; it does not have a separate password or guest approval step.

## Stack

- React 18, React Router, Bootstrap, and Vite
- Firebase Authentication and Realtime Database
- A Node.js service for scoped ZEGOCLOUD room tokens
- Browser WebRTC for local development with the Firebase Emulator Suite

## Engineering highlights

| Challenge | Implementation |
| --- | --- |
| Return users to a shared invitation after login | Protected routes preserve the original room URL |
| Keep the video provider secret out of the browser | A Node.js API verifies the Firebase session and issues a room-scoped token |
| Handle simultaneous joins and dropped connections | Four database seats use ownership rules and Firebase `onDisconnect` cleanup |
| Keep room browsing current | Realtime Database subscriptions update availability without refreshing the page |
| Develop without production accounts | Firebase emulators and a local WebRTC signaling service support the core workflow |
| Open the demo directly | A CDN serves the frontend independently of the video-token service |

## How it works

```mermaid
flowchart LR
    A[React app on CDN] --> B[Firebase Authentication]
    A <--> C[Realtime Database: rooms and presence]
    A -->|Firebase ID token and room ID| D[Node.js token API]
    D -->|Verify session and room| B
    D --> C
    D -->|Scoped video token| A
    A <--> E[ZEGOCLOUD audio and video]
```

The frontend handles navigation and call controls. Firebase stores accounts, room details, and occupied seats. The token API checks access before creating video credentials; its provider secret stays on the server.

## Local demo

Use Node.js 24.12 or newer and Java 17 or newer for the pinned Firebase CLI.

1. Run `npm ci`.
2. Create `.env.development.local` with the following demo configuration. Keep production credentials in `.env.local` or the hosting environment.

   ```dotenv
   REACT_APP_API_KEY=demo-key
   REACT_APP_AUTH_DOMAIN=demo-apnaplatform.firebaseapp.com
   REACT_APP_DATABASE_URL=https://demo-apnaplatform-default-rtdb.firebaseio.com
   REACT_APP_PROJECT_ID=demo-apnaplatform
   REACT_APP_APP_ID=1:123456789:web:demo
   REACT_APP_USE_FIREBASE_EMULATORS=true
   REACT_APP_ZEGO_TOKEN_URL=
   ```
3. Start Firebase in one terminal.

   ```bash
   npx --yes firebase-tools@14.12.0 emulators:start --only auth,database --project demo-apnaplatform
   ```

4. Run `npm start` in another terminal and open [localhost](http://127.0.0.1:3000).

Sign up, create a room, and open its invite in a second browser profile on the same computer. Select **Open video call** and **Join video call**, and allow camera and microphone access. Local accounts and rooms are stored in the emulators. To use a ZEGOCLOUD token endpoint during development, set `REACT_APP_ZEGO_TOKEN_URL` and restart the app.

Run the app test suite with `npm test`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Vite development server on port 3000 |
| `npm test` | Run the application tests once |
| `npm run build` | Build the production frontend into `build/` |
| `npm run start:video` | Start the video token API for development on port 3001 |
| `npm run start:production` | Serve the frontend and token API together |

Production builds require all five Firebase web configuration values and `REACT_APP_USE_FIREBASE_EMULATORS=false`. If you use `.env.development.local` for the emulator demo, run the standalone token service with an environment configured for the Firebase project you want to use.

## Project structure

```text
src/Components/         Authentication forms, navigation, and shared UI
src/Pages/             Room creation, directory, and call screens
src/rooms.js           Room lookup, subscriptions, and presence
src/firebase.js        Firebase initialization and emulator connections
server/video-token.cjs Session verification, video tokens, and production server
server/local-video.cjs Local WebRTC signaling
database.rules.json    Database access and seat ownership rules
render.yaml            Render deployment configuration
```

## Deploy on a Node.js host

Use a Node.js 24.12+ service with an HTTPS URL. The production process serves the built website, handles direct links such as `/room/<code>`, and serves `/api/room-token` on the same origin.

1. Create a Firebase web app, enable Email/Password sign-in, and create a Realtime Database. Add the deployed hostname to Firebase Authentication's authorized domains. Apply [the database rules](./database.rules.json) in the Firebase Console or with `firebase deploy --only database --project <project-id>`. If the Firebase project serves other apps, merge the rules with the rules for their database paths before publishing.
2. Set the five Firebase `REACT_APP_*` values from [the example environment file](./.env.example) in the host's build environment. Set `REACT_APP_USE_FIREBASE_EMULATORS=false`.
3. Set `ZEGO_APP_ID`, `ZEGO_SERVER_SECRET`, and `APNA_WEB_ORIGINS` in the server environment. Use a new ZEGOCLOUD secret because an older version of this project exposed its secret in client code. Enable room privilege checks in ZEGOCLOUD for room-scoped tokens. Use the HTTPS app origin with no trailing slash for `APNA_WEB_ORIGINS`.
4. Set the build command to `npm ci --include=dev && npm run build` and the start command to `npm run start:production`. The server listens on the host's `PORT` and exposes `/healthz` for health checks.
5. Verify the hosted URL in two browser sessions. Sign up, create a room, open its invite directly in the other session, and join with camera and mic enabled. Confirm that leaving releases a seat in the directory.

The production build records its public Firebase API key and database URL for the token service, so the browser and server use the same Firebase project. ZEGOCLOUD's secret is read at server startup.

On Render, [render.yaml](./render.yaml) defines the CDN frontend and Node.js backend. The static site builds with `REACT_APP_ZEGO_TOKEN_URL=https://apnaplatform.onrender.com/api/room-token`. The backend allows the frontend origin through `APNA_WEB_ORIGINS`. Add ZEGOCLOUD values only to the backend environment. Keep `.env.local` and server secrets out of Git.

The public demo is [apnaplatform-app.onrender.com](https://apnaplatform-app.onrender.com); the original `apnaplatform.onrender.com` address remains the backend. The frontend, signup, and room directory do not wait for that server. The free backend can still take time to start when opening a video call after inactivity. For consistently fast video setup, use an always-on backend plan. Camera and microphone access require browser permission, and provider trial or usage limits apply.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A Render startup page appears | Open the CDN demo at `https://apnaplatform-app.onrender.com` |
| First video connection takes a while | The free video-token backend may be starting after inactivity |
| Camera or microphone is unavailable | Check browser site permissions, device selection, and whether another app is using the device |
| Video service is unavailable | Check `/healthz`, server logs, Firebase configuration, and ZEGOCLOUD server credentials |
| Session expired | Sign in again and reopen the invite link |
| Room is full | Wait for a participant to leave; each room has four seats |
| Local emulator connection fails | Start Auth on port 9099 and Database on port 9000 with the demo project ID shown above |

The hosted signup, room creation, token API, room connection, seat release, and logout flows have been checked. A two-user hosted camera and microphone transmission check remains part of the deployment checklist. The video provider's trial or usage limits also apply to the public demo.

## Resume and interview notes

See the [interview guide](./INTERVIEW_GUIDE.md) for a resume bullet and a walkthrough of the architecture.

## Project origin

This project builds on [anupkr11/ApnaPlatform](https://github.com/anupkr11/ApnaPlatform). This repository adds the current authentication and room flows, presence rules, server-side video tokens, local call support, and production deployment setup.
