import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import NavBar from '../../Components/NavBar/navbar';
import LocalVideoCall from './LocalVideoCall';
import { countParticipants, findRoom, ROOM_CAPACITY, trackParticipant } from '../../rooms';

const localPreview = import.meta.env.DEV &&
  import.meta.env.REACT_APP_USE_FIREBASE_EMULATORS === 'true' && !import.meta.env.REACT_APP_ZEGO_TOKEN_URL;

const tokenUrl = import.meta.env.REACT_APP_ZEGO_TOKEN_URL || (
  import.meta.env.DEV ? 'http://127.0.0.1:3001/api/room-token' : '/api/room-token'
);

async function requestVideoToken(room, user, signal) {
  const url = new URL(tokenUrl, window.location.origin);
  url.searchParams.set('collection', room.collection);
  url.searchParams.set('key', room.key);
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + await user.getIdToken() },
    signal,
  });
  if (response.status === 409) throw new Error('This room is full. Try again when a seat opens.');
  if (response.status === 401) throw new Error('Your session expired. Sign in again and reopen the room.');
  if (response.status === 403 || response.status === 404) throw new Error('This room is no longer available.');
  if (!response.ok) throw new Error('The video service is temporarily unavailable. Try again in a moment.');

  const credentials = await response.json();
  if (!Number.isInteger(credentials.appId) || !credentials.token || !credentials.userId) {
    throw new Error('The video service returned an invalid response.');
  }
  return credentials;
}

function VideoCall({ room, user, onClose }) {
  const container = useRef(null);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  function retry() {
    setError('');
    setWarning('');
    setLoading(true);
    setAttempt((previous) => previous + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    const element = container.current;
    let meeting;
    let stopTracking;

    function closeCall() {
      if (!controller.signal.aborted) onClose();
    }

    async function start() {
      try {
        const [{ ZegoUIKitPrebuilt }, { appId, token, userId }] = await Promise.all([
          import('@zegocloud/zego-uikit-prebuilt'),
          requestVideoToken(room, user, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        const name = user.displayName || 'ApnaPlatform guest';
        const kitToken = ZegoUIKitPrebuilt.generateKitTokenForProduction(appId, token, room.roomCode, userId, name);
        meeting = ZegoUIKitPrebuilt.create(kitToken);
        meeting.joinRoom({
          container: element,
          scenario: { mode: ZegoUIKitPrebuilt.VideoConference },
          maxUsers: ROOM_CAPACITY,
          sharedLinks: [{ name: 'Invite link', url: window.location.origin + '/room/' + encodeURIComponent(room.roomCode) }],
          showLeavingView: false,
          onJoinRoom: () => {
            if (!controller.signal.aborted && !stopTracking) {
              stopTracking = trackParticipant(room, user.uid, () => {
                if (!controller.signal.aborted) setWarning('The room directory could not update your seat.');
              });
            }
          },
          onLeaveRoom: closeCall,
          onYouRemovedFromRoom: closeCall,
        });
        setLoading(false);
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error instanceof TypeError
            ? 'Could not reach the video service. Check your connection and try again.'
            : 'Could not open the video call. ' + error.message);
          setLoading(false);
        }
      }
    }

    start();
    return () => {
      controller.abort();
      stopTracking?.();
      meeting?.destroy();
    };
  }, [room, user, onClose, attempt]);

  return (
    <section aria-label="Video call">
      {loading && <p role="status">Connecting to video…</p>}
      {warning && <p role="status">{warning}</p>}
      {error && (
        <>
          <p role="alert" className="text-danger">{error}</p>
          <button type="button" className="btn btn-primary" onClick={retry}>Retry video call</button>
        </>
      )}
      <div ref={container} style={{ height: error ? 0 : '75vh' }} />
    </section>
  );
}

export default function RoomPage() {
  const { roomId } = useParams();
  const user = useOutletContext();
  const navigate = useNavigate();
  const navigateToDirectory = useCallback(() => navigate('/joinroom', { replace: true }), [navigate]);
  const [lookup, setLookup] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [callOpen, setCallOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    let active = true;
    findRoom(roomId).then((room) => {
      if (active) setLookup({ roomId, attempt, room });
    }).catch(() => {
      if (active) setLookup({ roomId, attempt, error: 'Could not load the room. Check your connection and try again.' });
    });
    return () => { active = false; };
  }, [roomId, attempt]);

  const current = lookup?.roomId === roomId && lookup?.attempt === attempt ? lookup : null;
  const room = current?.room;
  const inviteUrl = room ? window.location.origin + '/room/' + encodeURIComponent(room.roomCode) : '';

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopyStatus('Invite link copied.');
    } catch {
      setCopyStatus('Select the invite link to copy it.');
    }
  }

  if (callOpen && room) {
    return (
      <main className="container-fluid my-3">
        <div className="d-flex align-items-center justify-content-between px-3 mb-3">
          <h1 className="h3 mb-0">{room.name}</h1>
          <button type="button" className="btn btn-outline-secondary" onClick={() => setCallOpen(false)}>Back to room details</button>
        </div>
        {localPreview
          ? <LocalVideoCall room={room} user={user} onClose={navigateToDirectory} />
          : <VideoCall room={room} user={user} onClose={navigateToDirectory} />}
      </main>
    );
  }

  return (
    <>
      <NavBar />
      <main className="container my-5">
        {!current ? <p role="status">Finding room…</p> : current.error ? (
          <>
            <p role="alert" className="text-danger">{current.error}</p>
            <button type="button" className="btn btn-primary mb-3" onClick={() => setAttempt(attempt + 1)}>Try again</button>
          </>
        ) : !room ? <h1>Room not found</h1> : (
          <>
            <h1>{room.name}</h1>
            {room.stream && <p>{room.stream}</p>}
            <p>Room code <code>{room.roomCode}</code></p>
            <label htmlFor="invite-url" className="form-label">Invite link</label>
            <div className="input-group mx-auto mb-2" style={{ maxWidth: 620 }}>
              <input id="invite-url" className="form-control" value={inviteUrl} readOnly onFocus={(event) => event.target.select()} />
              <button type="button" className="btn btn-outline-primary" onClick={copyInvite}>Copy link</button>
            </div>
            <p role="status">{copyStatus}</p>
            {countParticipants(room) < ROOM_CAPACITY ? (
              <button type="button" className="btn btn-primary mb-3" onClick={() => setCallOpen(true)}>Open video call</button>
            ) : (
              <div className="mb-3">
                <p>This room is full.</p>
                <button type="button" className="btn btn-outline-primary" onClick={() => setAttempt(attempt + 1)}>Check seats again</button>
              </div>
            )}
          </>
        )}
        <p><Link to="/joinroom">Back to room directory</Link></p>
      </main>
    </>
  );

}
