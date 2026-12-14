import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { get, ref, set } from 'firebase/database';
import { useEffect, useState } from 'react';
import { ZegoUIKitPrebuilt } from '@zegocloud/zego-uikit-prebuilt';
import { createRoom, findRoom, subscribeToRooms, trackParticipant } from './rooms';
import App from './App';

let mockUser = null;
const mockSessionListeners = new Set();
const mockJoinRoom = vi.fn();
const mockDestroy = vi.fn();

vi.mock('./firebase', () => ({ auth: {}, database: {} }));
vi.mock('react-firebase-hooks/auth', () => ({
  useAuthState() {

    const [user, setUser] = useState(mockUser);
    useEffect(() => {
      mockSessionListeners.add(setUser);
      return () => { mockSessionListeners.delete(setUser); };
    }, []);
    return [user, false, undefined];
  },
}));
vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  updateProfile: vi.fn(),
}));
vi.mock('firebase/database', () => ({ get: vi.fn(), ref: vi.fn(), set: vi.fn() }));
vi.mock('./rooms', () => ({
  ROOM_CAPACITY: 4,
  countParticipants: (room) => Object.keys(room.participants || {}).length,
  createRoom: vi.fn(),
  findRoom: vi.fn(),
  subscribeToRooms: vi.fn(),
  trackParticipant: vi.fn(),
}));

vi.mock('react-chrono', () => ({ Chrono: () => null }));
vi.mock('@zegocloud/zego-uikit-prebuilt', () => ({
  ZegoUIKitPrebuilt: {
    VideoConference: 'VideoConference',
    create: vi.fn(() => ({ joinRoom: mockJoinRoom, destroy: mockDestroy })),
    generateKitTokenForProduction: vi.fn(() => 'kit-token'),
  },
}));

const user = { uid: 'user-1', displayName: 'Anup', getIdToken: vi.fn().mockResolvedValue('firebase-token') };
const room = {
  key: 'room-key',
  collection: 'rooms',
  roomCode: 'room-code',
  name: 'Interview practice',
  stream: 'Computer Science Engineering',
};
const newRoomCode = 'bf44854c-566c-4b99-a0f4-98e22c8bafbe';
const originalFetch = window.fetch;

function changeSession(nextUser) {
  mockUser = nextUser;
  mockSessionListeners.forEach((listener) => listener(nextUser));
}

function renderRoute(path, session = null) {
  mockUser = session;
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

function fillField(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  vi.clearAllMocks();
  user.getIdToken.mockResolvedValue('firebase-token');
  ZegoUIKitPrebuilt.create.mockReturnValue({ joinRoom: mockJoinRoom, destroy: mockDestroy });
  ZegoUIKitPrebuilt.generateKitTokenForProduction.mockReturnValue('kit-token');

  get.mockResolvedValue({ val: () => null });
  ref.mockImplementation((database, path) => path);
  set.mockResolvedValue();
  findRoom.mockResolvedValue(room);
  subscribeToRooms.mockImplementation((onRooms) => {
    onRooms([room]);
    return vi.fn();
  });
});

afterEach(() => {
  window.fetch = originalFetch;
});

test('the landing page opens signup and saves the selected stream', async () => {
  createUserWithEmailAndPassword.mockImplementation(async () => {
    changeSession(user);
    return { user };
  });
  updateProfile.mockResolvedValue();
  renderRoute('/');

  fireEvent.click(screen.getByRole('link', { name: 'Get Started' }));
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  fillField('Name', '  Anup  ');
  fillField('Email', 'anup@example.com');
  fillField('Password', 'a-password');
  fillField('Engineering stream', room.stream);
  fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

  expect(await screen.findByRole('link', { name: 'Create room' })).toBeInTheDocument();
  expect(createUserWithEmailAndPassword).toHaveBeenCalledWith({}, 'anup@example.com', 'a-password');
  expect(updateProfile).toHaveBeenCalledWith(user, { displayName: 'Anup' });
  expect(set).toHaveBeenCalledWith('profiles/user-1', { stream: room.stream });
});

test('login returns to the shared room and logout clears the session', async () => {
  signInWithEmailAndPassword.mockImplementation(async () => changeSession(user));
  signOut.mockImplementation(async () => changeSession(null));
  renderRoute('/room/room-code');

  expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  fillField('Email', 'anup@example.com');
  fillField('Password', 'a-password');
  fireEvent.click(screen.getByRole('button', { name: 'Login' }));

  expect(await screen.findByRole('heading', { name: room.name })).toBeInTheDocument();
  expect(findRoom).toHaveBeenCalledWith('room-code');

  fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
  await waitFor(() => expect(screen.getByRole('link', { name: 'Sign up' })).toBeInTheDocument());
});

test('the directory reacts to capacity changes and supports joining by code', async () => {
  const unsubscribe = vi.fn();
  subscribeToRooms.mockImplementation((onRooms) => {
    onRooms([{ ...room, participants: { a: 'a', b: 'b', c: 'c', d: 'd' } }]);
    return unsubscribe;
  });
  renderRoute('/joinroom', user);
  const table = screen.getByRole('table');
  expect(within(table).getByText('Full')).toBeInTheDocument();
  expect(within(table).queryByRole('link', { name: 'Join room' })).toBeNull();
  expect(subscribeToRooms).toHaveBeenCalledTimes(1);

  const onRooms = subscribeToRooms.mock.calls[0][0];
  act(() => onRooms([{ ...room, participants: { a: 'a' } }]));
  expect(within(table).getByText('3 / 4')).toBeInTheDocument();

  fillField('Room code', '  room-code  ');
  fireEvent.click(screen.getByRole('button', { name: 'Join by code' }));
  expect(await screen.findByRole('heading', { name: room.name })).toBeInTheDocument();
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

test('an unlisted room opens only after it is saved', async () => {
  const crypto = Object.getOwnPropertyDescriptor(window, 'crypto');
  Object.defineProperty(window, 'crypto', { configurable: true, value: { randomUUID: () => newRoomCode } });
  let finishCreate;
  createRoom.mockImplementation(() => new Promise((resolve) => { finishCreate = resolve; }));

  get.mockResolvedValue({ val: () => ({ stream: room.stream }) });
  findRoom.mockResolvedValue({ ...room, key: newRoomCode, roomCode: newRoomCode, collection: 'privateRooms' });

  try {
    renderRoute('/createroom', user);
    await waitFor(() => expect(screen.getByLabelText('Engineering stream')).toHaveValue(room.stream));
    fillField('Room name', room.name);
    fillField('Visibility', 'unlisted');
    fireEvent.click(screen.getByRole('button', { name: 'Create room' }));

    expect(screen.getByRole('button', { name: 'Creating room…' })).toBeDisabled();
    expect(findRoom).not.toHaveBeenCalled();
    expect(createRoom).toHaveBeenCalledWith({
      roomCode: newRoomCode,
      name: room.name,
      stream: room.stream,
      ownerUid: user.uid,
      unlisted: true,
    });

    await act(async () => finishCreate());
    expect(await screen.findByRole('heading', { name: room.name })).toBeInTheDocument();
    expect(screen.getByLabelText('Invite link')).toHaveValue(window.location.origin + '/room/' + newRoomCode);
  } finally {
    if (crypto) Object.defineProperty(window, 'crypto', crypto);
    else delete window.crypto;
  }
});

test('the video call uses a server token and cleans up presence and the SDK', async () => {
  const stopTracking = vi.fn();
  trackParticipant.mockReturnValue(stopTracking);
  window.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ appId: 123, token: 'provider-token', userId: 'video-user' }),
  });
  const view = renderRoute('/room/room-code', user);
  fireEvent.click(await screen.findByRole('button', { name: 'Open video call' }));

  await waitFor(() => expect(mockJoinRoom).toHaveBeenCalledTimes(1));
  expect(ZegoUIKitPrebuilt.generateKitTokenForProduction).toHaveBeenCalledWith(123, 'provider-token', 'room-code', 'video-user', user.displayName);
  expect(window.fetch).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({
    headers: { Authorization: 'Bearer firebase-token' },
  }));
  const config = mockJoinRoom.mock.calls[0][0];
  expect(config.maxUsers).toBe(4);
  act(() => config.onJoinRoom());
  expect(trackParticipant).toHaveBeenCalledWith(room, user.uid, expect.any(Function));

  view.unmount();
  expect(stopTracking).toHaveBeenCalledTimes(1);
  expect(mockDestroy).toHaveBeenCalledTimes(1);
});

test('a missing room shows a way back to the room directory', async () => {
  findRoom.mockResolvedValue(null);
  renderRoute('/room/missing', user);
  expect(await screen.findByRole('heading', { name: 'Room not found' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to room directory' })).toHaveAttribute('href', '/joinroom');
});
