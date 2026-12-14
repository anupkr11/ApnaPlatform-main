import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from './firebase';
import RoomPage from './Pages/Room';
import About from './Pages/About/home';
import HomePage from './Pages/Home';
import CreateRoom from './Pages/CreateRoom/CreateRoom';
import FirstPage from './Pages/FirstPage/FirstPage';
import SignIn from './Components/SignIn/Signin';
import SignUp from './Components/SignUp/SignUp';
import Advantage from './Components/Advantage/advantage';

function RequireAuth({ user, loading, error }) {
  const { pathname, search, hash } = useLocation();

  if (loading) return <p role="status" className="my-5">Checking your session…</p>;
  if (error) return <p role="alert" className="my-5">Could not check your session. Refresh to try again.</p>;
  if (!user) return <Navigate to="/login" state={{ from: pathname + search + hash }} replace />;

  return <Outlet context={user} />;
}

export default function App() {
  const [user, loading, error] = useAuthState(auth);

  return (
    <div className="App">
      <Routes>
        <Route path="/" element={<FirstPage user={user} />} />
        <Route path="/advantage" element={<Advantage />} />
        <Route path="/login" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route element={<RequireAuth user={user} loading={loading} error={error} />}>
          <Route path="/home" element={<About />} />
          <Route path="/joinroom" element={<HomePage />} />
          <Route path="/createroom" element={<CreateRoom />} />
          <Route path="/room/:roomId" element={<RoomPage />} />
        </Route>
        <Route path="*" element={
          <main className="container my-5">
            <h1>Page not found</h1>
            <Link to="/">Back to ApnaPlatform</Link>
          </main>
        } />
      </Routes>
    </div>
  );
}
