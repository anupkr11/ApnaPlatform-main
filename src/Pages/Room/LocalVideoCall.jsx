import { useEffect, useRef, useState } from 'react';
import { openLocalCall } from './localCall';

function VideoTile({ name, stream, muted, status }) {
  const video = useRef(null);
  useEffect(() => {
    const element = video.current;
    element.srcObject = stream;
    return () => { element.srcObject = null; };
  }, [stream]);
  return (
    <figure className="col-md-6">
      <video ref={video} autoPlay playsInline muted={muted} aria-label={name}
        className="w-100 rounded bg-dark" style={{ height: 'min(38vh, 320px)', objectFit: 'contain' }} controls={!muted} />
      <figcaption>{name}{status && ' · ' + status}</figcaption>
    </figure>
  );
}

export default function LocalVideoCall({ room, user, onClose }) {
  const stop = useRef(null);
  const [phase, setPhase] = useState('ready');
  const [error, setError] = useState('');
  const [media, setMedia] = useState(null);
  const [peers, setPeers] = useState([]);
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(true);
  useEffect(() => () => stop.current?.(), []);

  function join() {
    setPhase('joining');
    setError('');
    setPeers([]);
    stop.current = openLocalCall(room, user, {
      onMedia: (stream) => {
        setMedia(stream);
        setMic(Boolean(stream.getAudioTracks().length));
        setCamera(Boolean(stream.getVideoTracks().length));
      },
      onJoined: () => setPhase('joined'),
      onPeers: setPeers,
      onError: (message) => { setMedia(null); setError(message); setPhase('ready'); },
    });
  }

  function toggle(tracks, enabled, setEnabled) {
    tracks.forEach((track) => { track.enabled = !enabled; });
    setEnabled(!enabled);
  }

  return (
    <section className="container py-3" aria-label="Local video call">
      {error && <p role="alert" className="text-danger">{error}</p>}
      {phase === 'ready' && <button type="button" className="btn btn-primary" onClick={join}>Join video call</button>}
      {phase === 'joining' && <p role="status">Joining call…</p>}
      {phase === 'joined' && <>
        <div className="row justify-content-center">
          <VideoTile name={(user.displayName || 'Participant') + ' (you)'} stream={media} muted />
          {peers.map((peer) => <VideoTile key={peer.id} name={peer.name} stream={peer.media} status={peer.state} />)}
        </div>
        {!peers.length && <p role="status">Waiting for another participant…</p>}
        {!media?.getTracks().length && <p>You joined as a listener. Allow camera or microphone access and rejoin to share.</p>}
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <button className="btn btn-outline-primary" disabled={!media?.getAudioTracks().length}
            onClick={() => toggle(media.getAudioTracks(), mic, setMic)}>{mic ? 'Mute mic' : 'Unmute mic'}</button>
          <button className="btn btn-outline-primary" disabled={!media?.getVideoTracks().length}
            onClick={() => toggle(media.getVideoTracks(), camera, setCamera)}>{camera ? 'Turn camera off' : 'Turn camera on'}</button>
          <button className="btn btn-danger" onClick={onClose}>Leave call</button>
        </div>
      </>}
    </section>
  );
}
