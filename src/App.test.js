import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { set } from 'firebase/database';
import { ZegoUIKitPrebuilt } from '@zegocloud/zego-uikit-prebuilt';
import { createRoom, findRoom, subscribeToRooms, trackParticipant } from './rooms';
import App from './App';

let mockUser = null;
const mockSessionListeners = new Set();
const mockJoinRoom = jest.fn();
const mockDestroy = jest.fn();

jest.mock('./firebase', () => ({ auth: {}, database: {} }));
jest.mock('react-firebase-hooks/auth', () => ({
  useAuthState() {
    const { useEffect, useState } = require('react');
    const [user, setUser] = useState(mockUser);
    useEffect(() => {
      mockSessionListeners.add(setUser);
      return () => { mockSessionListeners.delete(setUser); };
    }, []);
    return [user, false, undefined];
  },
}));
jest.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  updateProfile: jest.fn(),
}));
jest.mock('firebase/database', () => ({ get: jest.fn(), ref: jest.fn(), set: jest.fn() }));
jest.mock('./rooms', () => ({
  ROOM_CAPACITY: 4,
  countParticipants: (room) => Object.keys(room.participants || {}).length,
  createRoom: jest.fn(),
  findRoom: jest.fn(),
  subscribeToRooms: jest.fn(),
  trackParticipant: jest.fn(),
}));
jest.mock('react-typical', () => ({ __esModule: true, default: ({ steps }) => steps[0] }));
jest.mock('react-chrono', () => ({ Chrono: () => null }));
jest.mock('@zegocloud/zego-uikit-prebuilt', () => ({
  ZegoUIKitPrebuilt: {
    VideoConference: 'VideoConference',
    create: jest.fn(() => ({ joinRoom: mockJoinRoom, destroy: mockDestroy })),
    generateKitTokenForProduction: jest.fn(() => 'kit-token'),
  },
}));

const user = { uid: 'user-1', displayName: 'Anup', getIdToken: jest.fn().mockResolvedValue('firebase-token') };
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
  jest.clearAllMocks();
  user.getIdToken.mockResolvedValue('firebase-token');
  ZegoUIKitPrebuilt.create.mockReturnValue({ joinRoom: mockJoinRoom, destroy: mockDestroy });
  ZegoUIKitPrebuilt.generateKitTokenForProduction.mockReturnValue('kit-token');
  const { get, ref } = require('firebase/database');
  get.mockResolvedValue({ val: () => null });
  ref.mockImplementation((database, path) => path);
  set.mockResolvedValue();
  findRoom.mockResolvedValue(room);
  subscribeToRooms.mockImplementation((onRooms) => {
    onRooms([room]);
    return jest.fn();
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
  expect(await screen.findByRole('link', { name: 'Sign up' })).toBeInTheDocument();
});

test('the directory reacts to capacity changes and supports joining by code', async () => {
  const unsubscribe = jest.fn();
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
  const { get } = require('firebase/database');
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
  const stopTracking = jest.fn();
  trackParticipant.mockReturnValue(stopTracking);
  window.fetch = jest.fn().mockResolvedValue({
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
