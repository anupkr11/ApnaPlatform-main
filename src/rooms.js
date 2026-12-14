import { child, equalTo, get, onDisconnect, onValue, orderByChild, push, query, ref, remove, set } from 'firebase/database';
import { database } from './firebase';

export const ROOM_CAPACITY = 4;

function roomFromSnapshot(snapshot, collection) {
  const room = snapshot.val();
  if (typeof room?.roomCode !== 'string' || typeof room.name !== 'string') return null;
  return { ...room, key: snapshot.key, collection };
}

export function countParticipants(room) {
  return Object.keys(room.participants || {}).length;
}

export function subscribeToRooms(onRooms, onError) {
  return onValue(ref(database, 'rooms'), (snapshot) => {
    const rooms = [];
    snapshot.forEach((child) => {
      const room = roomFromSnapshot(child, 'rooms');
      if (room) rooms.push(room);
    });
    onRooms(rooms.reverse());
  }, onError);
}

export async function createRoom({ roomCode, name, stream, ownerUid, unlisted }) {
  const collection = unlisted ? 'privateRooms' : 'rooms';
  const location = ref(database, collection + '/' + roomCode);
  const details = { roomCode, name, stream, ownerUid };

  try {
    await set(location, details);
  } catch (error) {
    // The previous write may have reached Firebase before the connection dropped.
    const existing = await get(location).then((snapshot) => snapshot.val()).catch(() => null);
    if (!Object.entries(details).every(([key, value]) => existing?.[key] === value)) throw error;
  }
}

export async function findRoom(identifier) {
  const code = identifier.trim().replace(/^:/, '');
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(code)) return null;

  for (const collection of ['rooms', 'privateRooms']) {
    const snapshot = await get(ref(database, collection + '/' + code));
    const room = roomFromSnapshot(snapshot, collection);
    if (room) return room;
  }

  // Older directory links removed the leading dash from Firebase push keys.
  if (code.length === 19) {
    const snapshot = await get(ref(database, 'rooms/-' + code));
    const room = roomFromSnapshot(snapshot, 'rooms');
    if (room) return room;
  }

  const matching = await get(query(ref(database, 'rooms'), orderByChild('roomCode'), equalTo(code)));
  let room = null;
  matching.forEach((child) => {
    room = roomFromSnapshot(child, 'rooms');
    return Boolean(room);
  });
  return room;
}

export function trackParticipant(room, uid, onError) {
  const participants = ref(database, room.collection + '/' + room.key + '/participants');
  const session = uid + ':' + push(participants).key;
  const seats = Array.from({ length: ROOM_CAPACITY }, (_, index) => 'seat-' + (index + 1));
  const attempts = new Map();
  let active = true;
  let pending = Promise.resolve();

  async function claimSeat() {
    if (!active) return;
    const occupied = (await get(participants)).val() || {};
    const existing = seats.find((seat) => occupied[seat]?.[session] === uid);
    const candidates = existing ? [existing, ...seats.filter((seat) => seat !== existing)] : seats;
    for (const seat of candidates) {
      if (!active) return;
      if (occupied[seat] && !occupied[seat][session]) continue;

      const location = child(participants, seat + '/' + session);
      const disconnect = onDisconnect(location);
      attempts.set(seat, { location, disconnect });
      try {
        await disconnect.remove();
        if (!active) {
          await disconnect.cancel();
          return;
        }
        await set(location, uid);
        return;
      } catch (error) {
        await disconnect.cancel().catch(() => {});
        if (error.code !== 'PERMISSION_DENIED') throw error;
      }
    }
    if (active) onError(new Error('No seat is available in this room.'));
  }

  const unsubscribe = onValue(ref(database, '.info/connected'), (snapshot) => {
    if (!snapshot.val()) return;
    pending = pending.then(claimSeat).catch((error) => {
      if (active) onError(error);
    });
  }, onError);

  return () => {
    active = false;
    unsubscribe();
    // Keep the server-side disconnect operation until Firebase confirms removal.
    for (const { location, disconnect } of attempts.values()) {
      remove(location).then(() => disconnect.cancel()).catch(() => {});
    }
  };
}
