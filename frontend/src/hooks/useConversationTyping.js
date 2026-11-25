import { useEffect, useRef, useState } from 'react';
export function useConversationTyping(socketRef, conversationId, userId) {
  const [activeRoom, setActiveRoom] = useState(null);
  const lastSent = useRef(-Infinity);
  useEffect(() => {
    const socket = socketRef?.current;
    let expiry;
    function clear() {
      clearTimeout(expiry);
      setActiveRoom(null);
    }
    function receive(event) {
      if (event.conversationId !== conversationId || event.userId === userId) return;
      clearTimeout(expiry);
      setActiveRoom(event.active ? conversationId : null);
      if (event.active) expiry = setTimeout(clear, 3000);
    }
    const join = () => socket?.emit('conversation:join', conversationId, () => {});
    join();
    socket?.on('connect', join);
    socket?.on('conversation:typing', receive);
    socket?.on('disconnect', clear);
    lastSent.current = -Infinity;
    return () => {
      clearTimeout(expiry);
      socket?.off('connect', join);
      socket?.off('disconnect', clear);
      socket?.off('conversation:typing', receive);
      if (socket?.connected) {
        socket.volatile.emit('conversation:typing', { conversationId, active: false });
        socket.emit('conversation:leave', conversationId);
      }
    };
  }, [socketRef, conversationId, userId]);
  function signalTyping(active) {
    const socket = socketRef?.current;
    if (!socket?.connected) return;
    const time = performance.now();
    if (active && time - lastSent.current < 1000) return;
    lastSent.current = active ? time : -Infinity;
    socket.volatile.emit('conversation:typing', { conversationId, active });
  }
  return { peerTyping: activeRoom === conversationId, signalTyping };
}
