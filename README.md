# 🚀 ApnaPlatform - Real-Time Mock Interview & Collaboration Platform

ApnaPlatform is a modern web application designed to help job seekers practice mock interviews and group discussions in real time with peer candidate communities.

---

## ✨ Key Features

- 🔐 **User Authentication**: Secure signup and login powered by **Firebase Authentication**.
- 📹 **Low-Latency Video Conferencing**: Multi-party video & audio rooms using **WebRTC** via `@zegocloud/zego-uikit-prebuilt`.
- 🏷️ **Dynamic Room Creation**: Create listed rooms or share an invite link for an unlisted session.
- 📊 **Live Room Directory**: Real-time view of active rooms, participant counts, and seat availability (max 4 per room).
- 📱 **Responsive UI**: Built with Bootstrap 5 and custom CSS for cross-device support.

---

## 🛠️ Technology Stack

- **Frontend**: React 18, React Router DOM v6, Bootstrap 5, React-Bootstrap
- **Real-Time Video**: `@zegocloud/zego-uikit-prebuilt` (WebRTC)
- **Backend & Database**: Firebase Authentication & Firebase Realtime Database
- **Utilities**: React-Typical and browser-generated UUIDs

---

## 📂 Project Architecture & Guide

For a detailed technical analysis of the codebase, data flow diagrams, security considerations, and interview presentation scripts, check out [`INTERVIEW_GUIDE.md`](./INTERVIEW_GUIDE.md).

---

## 🚀 Getting Started

### Prerequisites

- Node.js 22 or newer and npm.
- A Firebase project with Email/Password authentication enabled and a Realtime Database, or the Firebase emulators for local testing.
- A ZEGOCLOUD project to run video calls.

### Run locally

1. Run `npm ci` in the project directory.
2. Copy [`.env.example`](./.env.example) to `.env.local`. Fill in the Firebase web app values, the database URL, and `ZEGO_APP_ID` and `ZEGO_SERVER_SECRET` from the ZEGOCLOUD console. The ZEGOCLOUD secret is read by the Node server.
3. Apply [`database.rules.json`](./database.rules.json) to your Realtime Database using the Firebase Console or `firebase deploy --only database --project <project-id>`. Merge the rules with any other paths your database uses before deploying to a shared project.
4. Run `npm start` for the web app and `npm run start:video` in another terminal for the video token service. Open [localhost:3000](http://localhost:3000).

The previous browser code exposed its ZEGOCLOUD secret. Rotate that credential in the ZEGOCLOUD console before reusing the original project. Enable the room privilege checks in ZEGOCLOUD when using room-scoped tokens. Production calls require HTTPS and a token service reachable at `/api/room-token` or the configured `REACT_APP_ZEGO_TOKEN_URL`. Configure `APNA_WEB_ORIGINS` with the deployed web app origin and route browser URLs such as `/room/<code>` to `index.html`.

Sign up, select an engineering stream, and create a room. Listed rooms appear in the signed-in directory. Unlisted rooms can be opened by signed-in users with the invite link or room code. The directory counts users who have joined the video call.

### Test with local Firebase

Start the emulators in a separate terminal. Use Java 17 or newer with the pinned emulator CLI.

```bash
npx --yes firebase-tools@14.12.0 emulators:start --only auth,database --project demo-apnaplatform
```

Set these values in `.env.local` before starting the web app. Restart it after editing the file.

```dotenv
REACT_APP_USE_FIREBASE_EMULATORS=true
REACT_APP_PROJECT_ID=demo-apnaplatform
REACT_APP_DATABASE_URL=https://demo-apnaplatform-default-rtdb.firebaseio.com
REACT_APP_AUTH_DOMAIN=demo-apnaplatform.firebaseapp.com
REACT_APP_API_KEY=demo-key
REACT_APP_APP_ID=1:123456789:web:demo
```

With the emulators running, start the web app with `npm start`. Open the same room in two browser profiles on this computer, choose **Open video call** and then **Join video call**. Allow camera and microphone access when prompted. The development server handles signaling and the browsers exchange audio and video directly. To use ZEGOCLOUD in development, set `REACT_APP_ZEGO_TOKEN_URL` to your running video token endpoint and restart the web app.

```bash
npm test -- --watchAll=false --runInBand
npm run build
```
