import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import InputControl from '../InputControl/InputControl';
import { auth } from '../../firebase';
import './Signin.css';

export default function Signin() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);

    setError('');
    setPending(true);
    try {
      await signInWithEmailAndPassword(auth, fields.get('email').trim(), fields.get('password'));
      navigate(state?.from || '/home', { replace: true });
    } catch (error) {
      setError(error.code === 'auth/network-request-failed'
        ? 'Could not reach the login service. Check your connection and try again.'
        : 'Login failed. Check your email and password and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="container my-5">
      <h1 style={{ color: '#3498db' }}>Login</h1>
      <form onSubmit={handleSubmit} className="mx-auto" style={{ maxWidth: 500 }}>
        <InputControl id="login-email" name="email" label="Email" type="email" autoComplete="email" required />
        <InputControl id="login-password" name="password" label="Password" type="password" autoComplete="current-password" required />
        {error && <p className="text-danger" role="alert">{error}</p>}
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? 'Logging in…' : 'Login'}
        </button>
      </form>
      <p className="mt-3">New to ApnaPlatform? <Link to="/signup" state={state}>Sign up</Link></p>
      <Link to="/">Back to ApnaPlatform</Link>
    </main>
  );
}
