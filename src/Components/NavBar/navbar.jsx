import { useState } from 'react';
import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import { Link, NavLink, useNavigate, useOutletContext } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../../firebase';
import './navbar.css';

export default function NavBar({ user: publicUser }) {
  const protectedUser = useOutletContext();
  const user = publicUser || protectedUser;
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function handleLogout() {
    setError('');
    try {
      await signOut(auth);
      navigate('/', { replace: true });
    } catch {
      setError('Could not log out. Try again.');
    }
  }

  return (
    <Navbar bg="primary" expand="lg" collapseOnSelect>
      <Container>
        <Navbar.Brand as={Link} to="/">APNAPLATFORM</Navbar.Brand>
        <Navbar.Toggle aria-controls="main-navbar" />
        <Navbar.Collapse id="main-navbar">
          <Nav className="ms-auto">
            {user ? <>
              <Nav.Link as={NavLink} to="/home">About</Nav.Link>
              <Nav.Link as={NavLink} to="/joinroom">Join room</Nav.Link>
              <Nav.Link as={NavLink} to="/createroom">Create room</Nav.Link>
              <Nav.Link as="button" type="button" onClick={handleLogout}>Logout</Nav.Link>
            </> : <>
              <Nav.Link as={NavLink} to="/signup">Sign up</Nav.Link>
              <Nav.Link as={NavLink} to="/login">Login</Nav.Link>
            </>}
          </Nav>
          {error && <p role="alert" className="mb-0">{error}</p>}
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
