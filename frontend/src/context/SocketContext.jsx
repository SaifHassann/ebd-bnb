import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthContext.jsx';
import { getMe } from '../services/authService.js';
import { invalidateBookings, useBookingRead } from '../hooks/useBookings.js';
import { UnreadContext } from './UnreadContext.jsx';
export function SocketProvider({ children }) {
  const { user } = useAuth(),
    client = useQueryClient();
  const userId = user?._id;
  const socketRef = useRef(null);
  const unread = useBookingRead('/notifications/unread-count', {}, { refetchInterval: 30000 });
  useEffect(() => {
    if (!userId) return;
    // Browser WebSocket handshakes carry Origin; same-origin polling GETs may omit it.
    const socket = io({ autoConnect: true, withCredentials: true, transports: ['websocket'] });
    socketRef.current = socket;
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ebd-messaging') : null;
    let active = true,
      refreshing = false;
    const invalidate = () => invalidateBookings(client);
    const reconnect = async () => {
      if (refreshing || !active) return;
      refreshing = true;
      try {
        const account = await getMe();
        if (active && account) socket.connect();
        else if (active) {
          socket.disconnect();
          client.setQueryData(['auth', 'me'], null);
          client.removeQueries({
            predicate: (q) => q.queryKey[0] !== 'auth' && q.queryKey[0] !== 'config',
          });
        }
      } catch {
        if (active) client.invalidateQueries({ queryKey: ['auth'] });
      } finally {
        refreshing = false;
      }
    };
    if (channel) channel.onmessage = invalidate;
    window.addEventListener('focus', invalidate);
    socket.on('connect', invalidate);
    socket.on('message:new', invalidate);
    socket.on('conversation:read', invalidate);
    socket.on('unread:counts', invalidate);
    socket.on('booking:updated', invalidate);
    socket.on('notification:new', invalidate);
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') reconnect();
    });
    socket.on('connect_error', reconnect);
    return () => {
      active = false;
      socket.disconnect();
      socketRef.current = null;
      channel?.close();
      window.removeEventListener('focus', invalidate);
    };
  }, [userId, client]);
  return (
    <UnreadContext.Provider value={{ ...(user ? unread.data : {}), socketRef }}>
      {children}
    </UnreadContext.Provider>
  );
}
