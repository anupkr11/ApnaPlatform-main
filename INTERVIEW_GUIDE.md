# ApnaPlatform interview guide

## Resume entry

**ApnaPlatform | React, Firebase, WebRTC, Node.js**

- Built a mock interview platform with Firebase authentication, a room directory that updates in real time, invite links, and audio and video calls.
- Used Firebase Realtime Database rules and connection state to track up to four occupied seats per room and release seats when participants leave or disconnect.
- Added a Node.js endpoint that verifies Firebase sessions and issues room-scoped ZEGOCLOUD tokens, plus a local WebRTC demo that runs with Firebase emulators.

[Repository](https://github.com/anupkr11/ApnaPlatform-main) · [Live demo](https://apnaplatform-app.onrender.com)

The project started from [anupkr11/ApnaPlatform](https://github.com/anupkr11/ApnaPlatform). When discussing your contribution, explain the authentication fixes, room flows, presence rules, token service, and deployment changes you understand. The hosted room connection has been checked; complete a two-user camera and microphone test before claiming end-to-end hosted media verification.

## Explain the flow

1. A user signs in through Firebase Authentication. React Router sends guests to sign-in and returns them to their original invite link afterward.
2. A user creates a listed or unlisted room in Realtime Database. Listed rooms appear in the directory. An unlisted room can be opened by any signed-in user with its code or link.
3. In the hosted app, the browser requests a room token with its Firebase ID token. The Node.js service checks the session, room and occupancy before generating a scoped ZEGOCLOUD token. The ZEGOCLOUD secret lives on the server.
4. After a participant joins the call, the app writes their presence to an available seat. Firebase removes the presence when the browser leaves or disconnects. The room directory listens for changes and updates the available seat count.
5. In the local demo, the development server passes WebRTC setup messages between the browsers. The browsers exchange the audio and video directly.

## Discuss trade-offs

- **Persistence and presence.** Firebase stores room settings separately from the current connection state. A room link remains usable after everyone leaves.
- **Access.** Firebase rules restrict writes to authenticated owners and each participant's own presence entry. Unlisted rooms use possession of an invite link as the discovery mechanism.
- **Capacity.** The database grants at most one occupied session per seat. The hosted call also configures the video SDK's participant limit. The token endpoint's occupancy check is a snapshot taken before call setup.
- **Production verification.** Local calls exercise the app and presence logic. Hosted calls depend on a configured Firebase project, ZEGOCLOUD project, and a public HTTPS host. Use the [deployment checklist](./README.md#deploy-on-a-nodejs-host) for a two-user smoke check.
- **Hosting.** The frontend is served as static files from a CDN. Firebase handles authentication and room data directly, while a separate Node.js service issues video tokens. This removes backend startup delays from the landing page; a free sleeping backend can still delay the first video connection.
