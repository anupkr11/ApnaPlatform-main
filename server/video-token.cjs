const { createCipheriv, randomBytes, randomUUID } = require('node:crypto');
const { createServer } = require('node:http');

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

function startServer() {
  const appId = Number(process.env.ZEGO_APP_ID);
  const secret = Buffer.from(process.env.ZEGO_SERVER_SECRET || '', 'utf8');
  const firebaseApiKey = process.env.REACT_APP_API_KEY;
  const firebaseDatabaseUrl = process.env.REACT_APP_DATABASE_URL;
  const useEmulators = process.env.NODE_ENV !== 'production' && process.env.REACT_APP_USE_FIREBASE_EMULATORS === 'true';
  if (!Number.isInteger(appId) || appId < 1 || appId > 0xffffffff || secret.length !== 32 || !firebaseApiKey || !firebaseDatabaseUrl) {
    throw new Error('Set ZEGO_APP_ID, ZEGO_SERVER_SECRET (32 bytes), REACT_APP_API_KEY and REACT_APP_DATABASE_URL.');
  }

  const origins = new Set((process.env.APNA_WEB_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000').split(',').map((origin) => origin.trim()));
  const configuredDatabase = new URL(firebaseDatabaseUrl);
  if (configuredDatabase.protocol !== 'https:') throw new Error('Set REACT_APP_DATABASE_URL to the Firebase HTTPS URL.');
  const authUrl = new URL(useEmulators
    ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup'
    : 'https://identitytoolkit.googleapis.com/v1/accounts:lookup');
  authUrl.searchParams.set('key', firebaseApiKey);

  const server = createServer(async (request, response) => {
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
  });

  const port = Number(process.env.ZEGO_TOKEN_PORT || 3001);
  const host = process.env.ZEGO_TOKEN_HOST || '127.0.0.1';
  server.listen(port, host, () => console.log('ApnaPlatform video token service listening on ' + host + ':' + server.address().port));
  return server;
}

if (require.main === module) {
  try {
    startServer();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { startServer };
