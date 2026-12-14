const { randomUUID } = require('node:crypto');

module.exports = function registerLocalVideo(app) {
  const rooms = new Map();
  const sessions = new Map();
  const databaseName = new URL(process.env.REACT_APP_DATABASE_URL).hostname.split('.')[0];

  function send(member, event) {
    member.response.write(JSON.stringify(event) + '\n');
  }

  // The response stays open until the browser leaves. Only call setup data travels here.
  app.post('/api/local-video/join', async (request, response) => {
    const { collection, key } = request.query;
    if (!['rooms', 'privateRooms'].includes(collection) || typeof key !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(key)) {
      return response.sendStatus(400);
    }
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization || '')?.[1];
    if (!token) return response.sendStatus(401);

    try {
      const account = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo-key', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }), signal: AbortSignal.timeout(8000),
      });
      const user = account.ok && (await account.json()).users?.[0];
      if (!user) return response.sendStatus(401);
      const roomUrl = new URL('/' + collection + '/' + key + '/roomCode.json', 'http://127.0.0.1:9000');
      roomUrl.searchParams.set('ns', databaseName);
      roomUrl.searchParams.set('auth', token);
      const room = await fetch(roomUrl, { signal: AbortSignal.timeout(8000) });
      if (!room.ok || typeof await room.json() !== 'string') return response.sendStatus(404);
      if (response.destroyed) return;

      const path = collection + '/' + key;
      const members = rooms.get(path) || new Map();
      if (members.size >= 4) return response.sendStatus(409);
      const id = randomUUID();
      const member = { id, name: user.displayName || 'Participant', ticket: randomUUID(), members, response };
      response.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
      // Disable compression buffering on the development server by flushing each write.
      const peers = Array.from(members.values(), ({ id, name }) => ({ id, name }));
      rooms.set(path, members);
      members.set(id, member);
      sessions.set(id, member);
      response.on('close', () => {
        members.delete(id);
        sessions.delete(id);
        for (const peer of members.values()) send(peer, { type: 'left', id });
        if (!members.size) rooms.delete(path);
      });
      send(member, { type: 'joined', id, ticket: member.ticket, peers });
      for (const peer of members.values()) {
        if (peer !== member) send(peer, { type: 'arrival', id, name: member.name });
      }
    } catch {
      if (!response.headersSent) response.sendStatus(503);
      else response.end();
    }
  });

  app.post('/api/local-video/signal/:from/:to', async (request, response) => {
    const sender = sessions.get(request.params.from);
    if (!sender || request.headers.authorization !== 'Bearer ' + sender.ticket) return response.sendStatus(403);
    const peer = sender.members.get(request.params.to);
    if (!peer || peer === sender) return response.sendStatus(404);
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 65536) return response.sendStatus(413);
        chunks.push(chunk);
      }
      const { type, sdp } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!['offer', 'answer'].includes(type) || typeof sdp !== 'string') return response.sendStatus(400);
      if (!sender.members.has(peer.id) || !sessions.has(sender.id)) return response.sendStatus(404);
      send(peer, { type: 'signal', id: sender.id, description: { type, sdp } });
      response.sendStatus(204);
    } catch {
      response.sendStatus(400);
    }
  });
};
