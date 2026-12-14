import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { ref, set } from 'firebase/database';
import Form from 'react-bootstrap/Form';
import InputControl from '../InputControl/InputControl';
import { auth, database } from '../../firebase';
import { streams } from '../../streams';
import './Signup.css';

export default function SignUp() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const name = fields.get('name').trim();

    if (!name) {
      setError('Enter your name.');
      return;
    }

    setPending(true);
    setError('');
    let user = createdUser;
    try {
      if (!user) {
        const credentials = await createUserWithEmailAndPassword(auth, fields.get('email').trim(), fields.get('password'));
        user = credentials.user;
        setCreatedUser(user);
      }
      await updateProfile(user, { displayName: name });
      await set(ref(database, 'profiles/' + user.uid), { stream: fields.get('stream') });
      navigate(state?.from || '/home', { replace: true });
    } catch (error) {
      if (user) {
        setError('Your account was created. Try saving your profile again.');
      } else if (error.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Log in to continue.');
      } else {
        setError('Could not create your account. Check your details and try again.');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="container my-5">
      <h1 style={{ color: '#3498db' }}>Sign up</h1>
      <form onSubmit={handleSubmit} className="mx-auto" style={{ maxWidth: 500 }}>
        <InputControl id="signup-name" name="name" label="Name" autoComplete="name" maxLength={80} required />
        <InputControl id="signup-email" name="email" label="Email" type="email" autoComplete="email" disabled={Boolean(createdUser)} required />
        <InputControl id="signup-password" name="password" label="Password" type="password" autoComplete="new-password" minLength={6} disabled={Boolean(createdUser)} required />
        <Form.Group controlId="signup-stream" className="mb-3">
          <Form.Label>Engineering stream</Form.Label>
          <Form.Select name="stream" required>
            <option value="">Select a stream</option>
            {streams.map((stream) => <option key={stream}>{stream}</option>)}
          </Form.Select>
        </Form.Group>
        {error && <p className="text-danger" role="alert">{error}</p>}
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? 'Saving…' : createdUser ? 'Save profile' : 'Sign up'}
        </button>
      </form>
      <p className="mt-3">Already have an account? <Link to="/login" state={state}>Login</Link></p>
      <Link to="/">Back to ApnaPlatform</Link>
    </main>
  );
}
