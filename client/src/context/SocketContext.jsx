import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthContext.jsx';
import { getMe } from '../services/authService.js';
import { invalidateBookings } from '../hooks/useBookings.js';
export function SocketProvider({ children }) {
  const { user } = useAuth(),
    client = useQueryClient();
  const userId = user?._id;
  useEffect(() => {
    if (!userId) return;
    const socket = io({ autoConnect: true, withCredentials: true });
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
    socket.on('connect', invalidate);
    socket.on('booking:updated', invalidate);
    socket.on('notification:new', invalidate);
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') reconnect();
    });
    socket.on('connect_error', reconnect);
    return () => {
      active = false;
      socket.disconnect();
    };
  }, [userId, client]);
  return children;
}
