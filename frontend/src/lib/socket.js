import { io } from 'socket.io-client';
import { useEffect, useRef, useState } from 'react';
import { SOCKET_URL } from './constants';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });
  }
  return socket;
}

/** Subscribe to a socket event; the handler is kept fresh between renders. */
export function useSocketEvent(event, handler, room) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const s = getSocket();
    if (!s.connected) s.connect();

    const listener = (payload) => handlerRef.current?.(payload);
    if (event) s.on(event, listener);

    if (room) {
      s.emit(room.join, room.id);
      return () => {
        if (event) s.off(event, listener);
        s.emit(room.leave, room.id);
      };
    }

    return () => {
      if (event) s.off(event, listener);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, room?.join, room?.id]);
}

/** Tracks whether the real-time connection is up. */
export function useSocketStatus() {
  const [connected, setConnected] = useState(() => getSocket().connected);

  useEffect(() => {
    const s = getSocket();
    if (!s.connected) s.connect();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
    };
  }, []);

  return connected;
}

export const SOCKET_EVENTS = {
  MATCH_UPDATE: 'match:update',
  MATCH_CREATED: 'match:created',
  COMMENTARY_NEW: 'commentary:new',
  AUCTION_UPDATE: 'auction:update',
  AUCTION_BID: 'auction:bid',
  AUCTION_SOLD: 'auction:sold',
  PLAYER_UPDATE: 'player:update',
  TEAM_UPDATE: 'team:update',
};
