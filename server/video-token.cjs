const { createCipheriv, randomBytes, randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { extname, join } = require('node:path');
const express = require('express');

const roomKeyPattern = /^[a-zA-Z0-9_-]{1,64}$/;
const tokenLifetimeSeconds = 3600;
const capacity = 4;

function createRoomToken(appId, secret, userId, roomId) {
  // ZEGOCLOUD Token04 uses authenticated encryption with AES-GCM (mode 1).
  const issuedAt = Math.floor(Date.now() / 1000);
  const expires = issuedAt + tokenLifetimeSeconds;
  const body = JSON.stringify({
    app_id: appId,
    user_id: userId,
    nonce: randomBytes(4).readInt32BE(),
    ctime: issuedAt,
    expire: expires,
    payload: JSON.stringify({
      room_id: roomId,
      privilege: { 1: 1, 2: 1 },
      stream_id_list: null,
    }),
  });
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secret, iv);
  const encrypted = Buffer.concat([cipher.update(body, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  const prefix = Buffer.alloc(10);
  prefix.writeBigInt64BE(BigInt(expires));
  prefix.writeUInt16BE(iv.length, 8);
  const encryptedLength = Buffer.alloc(2);
  encryptedLength.writeUInt16BE(encrypted.length);

  return '04' + Buffer.concat([prefix, iv, encryptedLength, encrypted, Buffer.from([1])]).toString('base64');
}

function startServer({ serveWeb = false } = {}) {
  const webDirectory = join(__dirname, '..', 'build');
  const indexFile = join(webDirectory, 'index.html');
  const firebaseConfig = serveWeb ? readBuildConfig(webDirectory, indexFile) : {
    apiKey: process.env.REACT_APP_API_KEY,
    databaseURL: process.env.REACT_APP_DATABASE_URL,
  };
  const appId = Number(process.env.ZEGO_APP_ID);
  const secret = Buffer.from(process.env.ZEGO_SERVER_SECRET || '', 'utf8');
  const firebaseApiKey = firebaseConfig.apiKey;
  const firebaseDatabaseUrl = firebaseConfig.databaseURL;
  const useEmulators = !serveWeb && process.env.NODE_ENV !== 'production' && process.env.REACT_APP_USE_FIREBASE_EMULATORS === 'true';
  if (!Number.isInteger(appId) || appId < 1 || appId > 0xffffffff || secret.length !== 32) {
    throw new Error('Set ZEGO_APP_ID and ZEGO_SERVER_SECRET (32 bytes).');
  }
  if (!firebaseApiKey || !firebaseDatabaseUrl) {
    throw new Error('Set REACT_APP_API_KEY and REACT_APP_DATABASE_URL.');
  }

  const origins = new Set((process.env.APNA_WEB_ORIGINS || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000,http://127.0.0.1:3000').split(',').map((origin) => origin.trim()));
  const configuredDatabase = new URL(firebaseDatabaseUrl);
  if (configuredDatabase.protocol !== 'https:') throw new Error('Set REACT_APP_DATABASE_URL to the Firebase HTTPS URL.');
  const authUrl = new URL(useEmulators
    ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup'
    : 'https://identitytoolkit.googleapis.com/v1/accounts:lookup');
  authUrl.searchParams.set('key', firebaseApiKey);

  async function handleToken(request, response) {
    function respond(status, data) {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(data));
    }

    try {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname !== '/api/room-token') return respond(404, { error: 'Not found.' });
      const { origin, authorization } = request.headers;
      if (origin) {
        if (!origins.has(origin)) return respond(403, { error: 'Origin not allowed.' });
        response.setHeader('Access-Control-Allow-Origin', origin);
        response.setHeader('Vary', 'Origin');
      }
      if (request.method === 'OPTIONS') {
        response.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET',
          'Access-Control-Allow-Headers': 'Authorization',
        });
        response.end();
        return;
      }
      if (request.method !== 'GET') return respond(405, { error: 'Method not allowed.' });
      const authToken = /^Bearer (\S+)$/.exec(authorization || '')?.[1];
      if (!authToken) return respond(401, { error: 'Sign in to join a room.' });

      const collection = url.searchParams.get('collection');
      const key = url.searchParams.get('key');
      if (!['rooms', 'privateRooms'].includes(collection) || !key || !roomKeyPattern.test(key)) {
        return respond(400, { error: 'Invalid room.' });
      }

      const account = await fetch(authUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: authToken }),
        signal: AbortSignal.timeout(8000),
      });
      if (account.status >= 500) return respond(502, { error: 'Could not reach Firebase Authentication.' });
      if (!account.ok || !(await account.json()).users?.[0]?.localId) {
        return respond(401, { error: 'Your session has expired.' });
      }

      const roomUrl = new URL('/' + collection + '/' + key + '.json', useEmulators ? 'http://127.0.0.1:9000' : configuredDatabase);
      if (useEmulators) roomUrl.searchParams.set('ns', configuredDatabase.hostname.split('.')[0]);
      roomUrl.searchParams.set('auth', authToken);
      const result = await fetch(roomUrl, { signal: AbortSignal.timeout(8000) });
      if (result.status === 401 || result.status === 403) return respond(403, { error: 'This room is unavailable.' });
      if (!result.ok) return respond(502, { error: 'Could not reach the room directory.' });
      const room = await result.json();

      if (typeof room?.roomCode !== 'string' || !roomKeyPattern.test(room.roomCode)) {
        return respond(404, { error: 'Room not found.' });
      }
      if (Object.keys(room.participants || {}).length >= capacity) {
        return respond(409, { error: 'The room is full.' });
      }

      const userId = randomUUID();
      const token = createRoomToken(appId, secret, userId, room.roomCode);
      respond(200, { appId, userId, token });
    } catch {
      respond(502, { error: 'Could not connect to the video service.' });
    }
  }

  const handler = serveWeb ? createWebApp(webDirectory, indexFile, handleToken) : handleToken;
  const server = createServer(handler);
  const port = Number((serveWeb && process.env.PORT) || process.env.ZEGO_TOKEN_PORT || 3001);
  const host = process.env.ZEGO_TOKEN_HOST || (serveWeb ? '0.0.0.0' : '127.0.0.1');
  server.listen(port, host, () => console.log('ApnaPlatform listening on ' + host + ':' + server.address().port));
  return server;
}

function readBuildConfig(webDirectory, indexFile) {
  try {
    readFileSync(indexFile);
    return JSON.parse(readFileSync(join(webDirectory, '.firebase-config.json'), 'utf8'));
  } catch {
    throw new Error('Run npm run build with Firebase web configuration before starting the production app.');
  }
}

function createWebApp(webDirectory, indexFile, handleToken) {
  const app = express();
  app.disable('x-powered-by');
  app.use((request, response, next) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.get('/healthz', (request, response) => response.json({ status: 'ok' }));
  app.all('/api/room-token', handleToken);
  app.use('/api', (request, response) => response.status(404).json({ error: 'Not found.' }));
  app.use('/assets', express.static(join(webDirectory, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(webDirectory, { index: false }));
  app.use((request, response) => {
    if (['GET', 'HEAD'].includes(request.method) && request.accepts('html') && !extname(request.path)) {
      response.setHeader('Cache-Control', 'no-cache');
      return response.sendFile(indexFile);
    }
    response.sendStatus(404);
  });
  return app;
}

if (require.main === module) {
  try {
    startServer({ serveWeb: process.argv.includes('--serve-web') });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { startServer };
