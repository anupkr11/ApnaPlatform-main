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

export function createRoom({ roomCode, name, stream, ownerUid, unlisted }) {
  const collection = unlisted ? 'privateRooms' : 'rooms';
  return set(ref(database, collection + '/' + roomCode), { roomCode, name, stream, ownerUid });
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
  const participant = child(participants, uid + ':' + push(participants).key);
  const disconnect = onDisconnect(participant);
  let active = true;

  const unsubscribe = onValue(ref(database, '.info/connected'), async (snapshot) => {
    if (!snapshot.val()) return;
    try {
      await disconnect.remove();
      if (active) await set(participant, uid);
    } catch (error) {
      if (active) onError(error);
    }
  }, onError);

  return () => {
    active = false;
    unsubscribe();
    // Keep the server-side disconnect operation as a fallback until removal succeeds.
    remove(participant).then(() => disconnect.cancel()).catch(() => {});
  };
}
