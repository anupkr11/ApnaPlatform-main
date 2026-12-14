import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import NavBar from '../../Components/NavBar/navbar';
import { countParticipants, ROOM_CAPACITY, subscribeToRooms } from '../../rooms';
import { streams } from '../../streams';
import web from './image/imag1.webp';
import './about.css';

export default function HomePage() {
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');
  const [stream, setStream] = useState('');
  const navigate = useNavigate();

  useEffect(() => subscribeToRooms(setRooms, () => {
    setError('Could not load the room directory. Refresh to try again.');
  }), []);

  function joinByCode(event) {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get('roomCode').trim();
    if (code) navigate('/room/' + encodeURIComponent(code));
  }

  const visibleRooms = rooms?.filter((room) => !stream || room.stream === stream);

  return (
    <div className="home-page">
      <NavBar />
      <main className="container my-5">
        <section className="row align-items-center">
          <div className="col-lg-6 text-start">
            <h1 className="brand-name">Join an interview room</h1>
            <p>Practice with peers or enter a room code someone shared with you.</p>
            <form onSubmit={joinByCode}>
              <label htmlFor="join-room-code" className="form-label">Room code</label>
              <div className="input-group">
                <input id="join-room-code" name="roomCode" className="form-control" maxLength={65} required />
                <button type="submit" className="btn btn-primary">Join by code</button>
              </div>
            </form>
          </div>
          <div className="col-lg-6 header-img mt-4">
            <img src={web} className="img-fluid animated" alt="" />
          </div>
        </section>
        <section className="mt-5">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <h2 className="mb-0">Room directory</h2>
            <div>
              <label className="visually-hidden" htmlFor="stream-filter">Filter by stream</label>
              <select id="stream-filter" className="form-select" value={stream} onChange={(event) => setStream(event.target.value)}>
                <option value="">All streams</option>
                {streams.map((item) => <option key={item}>{item}</option>)}
              </select>
            </div>
          </div>
          {error ? <p role="alert" className="text-danger">{error}</p> : !visibleRooms ? (
            <p role="status">Loading rooms…</p>
          ) : visibleRooms.length === 0 ? (
            <p>No rooms found. <Link to="/createroom">Create a room</Link></p>
          ) : (
            <div className="table-responsive">
              <table className="table table-striped table-hover align-middle">
                <thead>
                  <tr>
                    <th scope="col">Room</th>
                    <th scope="col">Stream</th>
                    <th scope="col">Room code</th>
                    <th scope="col">Available seats</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRooms.map((room) => {
                    const seats = Math.max(0, ROOM_CAPACITY - countParticipants(room));
                    return (
                      <tr key={room.key}>
                        <td>{room.name}</td>
                        <td>{room.stream || 'Any stream'}</td>
                        <td><code>{room.roomCode}</code></td>
                        <td>{seats} / {ROOM_CAPACITY}</td>
                        <td>{seats ? (
                          <Link className="btn btn-outline-primary" to={'/room/' + encodeURIComponent(room.key)}>Join room</Link>
                        ) : <span>Full</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
