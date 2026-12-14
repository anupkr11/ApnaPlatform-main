import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { get, ref } from 'firebase/database';
import NavBar from '../../Components/NavBar/navbar';
import { database } from '../../firebase';
import { createRoom } from '../../rooms';
import { streams } from '../../streams';
import web from './image/imag1.webp';
import './about.css';

export default function CreateRoom() {
  const user = useOutletContext();
  const navigate = useNavigate();
  const [roomCode] = useState(() => window.crypto.randomUUID());
  const [stream, setStream] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    get(ref(database, 'profiles/' + user.uid)).then((snapshot) => {
      const savedStream = snapshot.val()?.stream;
      if (active && streams.includes(savedStream)) setStream((selected) => selected || savedStream);
    }).catch(() => {});
    return () => { active = false; };
  }, [user.uid]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const name = fields.get('name').trim();
    if (!name) {
      setError('Enter a room name.');
      return;
    }

    setPending(true);
    setError('');
    try {
      await createRoom({
        roomCode,
        name,
        stream,
        ownerUid: user.uid,
        unlisted: fields.get('visibility') === 'unlisted',
      });
      navigate('/room/' + roomCode, { replace: true });
    } catch {
      setError('Could not create the room. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <NavBar />
      <main className="container my-5">
        <div className="row align-items-center">
          <section className="col-lg-6 text-start">
            <h1 className="brand-name">Create a room</h1>
            <p>Host a mock interview or group discussion for up to four people.</p>
            <form onSubmit={handleSubmit}>
              <label className="form-label" htmlFor="room-name">Room name</label>
              <input id="room-name" className="form-control mb-3" name="name" maxLength={80} required />
              <label className="form-label" htmlFor="room-stream">Engineering stream</label>
              <select id="room-stream" className="form-select mb-3" value={stream} onChange={(event) => setStream(event.target.value)}>
                <option value="">Any stream</option>
                {streams.map((item) => <option key={item}>{item}</option>)}
              </select>
              <label className="form-label" htmlFor="room-visibility">Visibility</label>
              <select id="room-visibility" className="form-select mb-3" name="visibility">
                <option value="public">Listed in the room directory</option>
                <option value="unlisted">Unlisted (share the link or code)</option>
              </select>
              {error && <p role="alert" className="text-danger">{error}</p>}
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? 'Creating room…' : 'Create room'}
              </button>
            </form>
          </section>
          <div className="col-lg-6 header-img mt-4">
            <img src={web} className="img-fluid animated" alt="" />
          </div>
        </div>
      </main>
    </>
  );
}
