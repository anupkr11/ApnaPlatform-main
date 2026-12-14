import { trackParticipant } from '../../rooms';

async function getMedia() {
  if (!navigator.mediaDevices?.getUserMedia) return new MediaStream();
  const options = [{ audio: true, video: true }, { audio: true }, { video: true }];
  for (const constraints of options) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (error) {
      if (error.name === 'NotAllowedError') break;
    }
  }
  return new MediaStream();
}

function gatherCandidates(connection) {
  return new Promise((resolve) => {
    if (connection.iceGatheringState === 'complete') return resolve();
    const finish = () => {
      clearTimeout(timer);
      connection.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => { if (connection.iceGatheringState === 'complete') finish(); };
    const timer = setTimeout(finish, 4000);
    connection.addEventListener('icegatheringstatechange', check);
  });
}

export function openLocalCall(room, user, { onMedia, onJoined, onPeers, onError }) {
  const controller = new AbortController();
  const { signal } = controller;
  const peers = new Map();
  let stream;
  let session;
  let stopTracking;

  function publishPeers() {
    if (!signal.aborted) onPeers(Array.from(peers.values(), ({ id, name, media, state }) => ({ id, name, media, state })));
  }

  function close() {
    controller.abort();
    stopTracking?.();
    stopTracking = null;
    for (const { connection } of peers.values()) connection.close();
    peers.clear();
    stream?.getTracks().forEach((track) => track.stop());
  }

  function addPeer({ id, name }, offers = false) {
    const connection = new RTCPeerConnection();
    const peer = { id, name, connection, media: new MediaStream(), state: 'connecting' };
    peers.set(id, peer);
    for (const kind of ['audio', 'video']) {
      const track = stream.getTracks().find((item) => item.kind === kind);
      if (track) connection.addTrack(track, stream);
      else if (offers) connection.addTransceiver(kind, { direction: 'recvonly' });
    }
    connection.ontrack = ({ track }) => {
      peer.media.addTrack(track);
      publishPeers();
    };
    connection.onconnectionstatechange = () => {
      peer.state = connection.connectionState;
      publishPeers();
    };
    publishPeers();
    return peer;
  }

  async function sendDescription(peer, type) {
    const { connection } = peer;
    const description = type === 'offer' ? await connection.createOffer() : await connection.createAnswer();
    await connection.setLocalDescription(description);
    await gatherCandidates(connection);
    if (signal.aborted || !peers.has(peer.id)) return;
    const response = await fetch('/api/local-video/signal/' + session.id + '/' + peer.id, {
      method: 'POST', signal,
      headers: { Authorization: 'Bearer ' + session.ticket, 'Content-Type': 'application/json' },
      body: JSON.stringify(connection.localDescription),
    });
    if (!response.ok && response.status !== 404) throw new Error('Could not exchange call details.');
  }

  function negotiate(peer, operation) {
    operation.catch(() => {
      if (!signal.aborted && peers.has(peer.id)) {
        peer.state = 'failed';
        publishPeers();
      }
    });
  }

  function handle(event) {
    if (event.type === 'joined') {
      session = event;
      stopTracking = trackParticipant(room, user.uid, () => {});
      onJoined();
      for (const info of event.peers) {
        const peer = addPeer(info, true);
        negotiate(peer, sendDescription(peer, 'offer'));
      }
    } else if (event.type === 'arrival') {
      addPeer(event);
    } else if (event.type === 'left') {
      const peer = peers.get(event.id);
      peers.delete(event.id);
      peer?.connection.close();
      publishPeers();
    } else if (event.type === 'signal') {
      const peer = peers.get(event.id);
      if (!peer) return;
      negotiate(peer, peer.connection.setRemoteDescription(event.description).then(() => {
        if (event.description.type === 'offer') return sendDescription(peer, 'answer');
      }));
    }
  }

  async function start() {
    if (!window.RTCPeerConnection) throw new Error('This browser does not support video calls.');
    stream = await getMedia();
    if (signal.aborted) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    onMedia(stream);
    const query = new URLSearchParams({ collection: room.collection, key: room.key });
    const response = await fetch('/api/local-video/join?' + query, {
      method: 'POST', signal, headers: { Authorization: 'Bearer ' + await user.getIdToken() },
    });
    if (response.status === 409) throw new Error('This room is full.');
    if (!response.ok) throw new Error('Could not join the local call. Please try again.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffered = '';
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) throw new Error('The local call disconnected. Join again to reconnect.');
      buffered += decoder.decode(value, { stream: true });
      const lines = buffered.split('\n');
      buffered = lines.pop();
      for (const line of lines) if (line) handle(JSON.parse(line));
    }
  }

  start().catch((error) => {
    if (!signal.aborted) {
      close();
      onError(error.message);
    }
  });
  return close;
}
