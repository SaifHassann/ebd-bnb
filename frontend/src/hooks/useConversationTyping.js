import { useEffect, useRef, useState } from 'react';
export function useConversationTyping(socketRef, conversationId, userId) {
  const [activeRoom, setActiveRoom] = useState(null);
  const lastSent = useRef(-Infinity);
  const pending = useRef(null);
  const joined = useRef(false);
  const emitPending = useRef(null);
  useEffect(() => {
    const socket = socketRef?.current;
    let expiry,
      retry,
      joining = false,
      mounted = true;
    joined.current = false;
    lastSent.current = -Infinity;
    function clear() {
      clearTimeout(expiry);
      setActiveRoom(null);
    }
    function sendPending() {
      const active = pending.current;
      if (active === null || !mounted || !socket?.connected || !joined.current) return;
      const wait = active ? 1000 - (performance.now() - lastSent.current) : 0;
      if (wait > 0) {
        clearTimeout(retry);
        retry = setTimeout(sendPending, wait);
        return;
      }
      clearTimeout(retry);
      pending.current = null;
      lastSent.current = active ? performance.now() : -Infinity;
      socket.volatile.emit('conversation:typing', { conversationId, active });
    }
    function receive(event) {
      if (event.conversationId !== conversationId || event.userId === userId) return;
      clearTimeout(expiry);
      setActiveRoom(event.active ? conversationId : null);
      if (event.active) expiry = setTimeout(clear, 3000);
    }
    function join() {
      if (!socket?.connected || joining || joined.current) return;
      joining = true;
      socket.emit('conversation:join', conversationId, (result) => {
        joining = false;
        if (!mounted) return;
        joined.current = Boolean(result?.joined);
        if (joined.current) sendPending();
      });
    }
    function disconnect() {
      joining = false;
      joined.current = false;
      clear();
    }
    emitPending.current = sendPending;
    socket?.on('connect', join);
    socket?.on('conversation:typing', receive);
    socket?.on('disconnect', disconnect);
    join();
    return () => {
      mounted = false;
      clearTimeout(expiry);
      clearTimeout(retry);
      emitPending.current = null;
      socket?.off('connect', join);
      socket?.off('disconnect', disconnect);
      socket?.off('conversation:typing', receive);
      const wasJoined = joined.current;
      joined.current = false;
      pending.current = null;
      if (socket?.connected && wasJoined) {
        socket.volatile.emit('conversation:typing', { conversationId, active: false });
        socket.emit('conversation:leave', conversationId);
      }
    };
  }, [socketRef, conversationId, userId]);
  function signalTyping(active) {
    pending.current = active;
    emitPending.current?.();
  }
  return { peerTyping: activeRoom === conversationId, signalTyping };
}
