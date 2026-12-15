import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useConversationTyping } from './useConversationTyping.js';

function makeSocket() {
  const listeners = new Map();
  let joinAck;
  const socket = {
    connected: false,
    on: vi.fn((event, listener) => listeners.set(event, listener)),
    off: vi.fn((event, listener) => {
      if (listeners.get(event) === listener) listeners.delete(event);
    }),
    emit: vi.fn((event, _id, ack) => {
      if (event === 'conversation:join') joinAck = ack;
    }),
    volatile: { emit: vi.fn() },
  };
  return {
    socket,
    connect: () => listeners.get('connect')?.(),
    receive: (event) => listeners.get('conversation:typing')?.(event),
    acknowledgeJoin: (result) => joinAck?.(result),
  };
}

it('queues typing until the socket is connected and authorized in the conversation room', () => {
  const fake = makeSocket();
  const { result } = renderHook(() =>
    useConversationTyping({ current: fake.socket }, 'conversation-1', 'user-1'),
  );

  act(() => result.current.signalTyping(true));
  expect(fake.socket.volatile.emit).not.toHaveBeenCalled();

  fake.socket.connected = true;
  act(() => fake.connect());
  expect(fake.socket.emit).toHaveBeenCalledWith(
    'conversation:join',
    'conversation-1',
    expect.any(Function),
  );
  expect(fake.socket.volatile.emit).not.toHaveBeenCalled();

  act(() => fake.acknowledgeJoin({ joined: true }));
  expect(fake.socket.volatile.emit).toHaveBeenCalledWith('conversation:typing', {
    conversationId: 'conversation-1',
    active: true,
  });

  act(() => fake.receive({ conversationId: 'conversation-1', userId: 'user-2', active: true }));
  expect(result.current.peerTyping).toBe(true);
  act(() => fake.receive({ conversationId: 'conversation-1', userId: 'user-1', active: true }));
  expect(result.current.peerTyping).toBe(true);

  act(() => result.current.signalTyping(false));
  expect(fake.socket.volatile.emit).toHaveBeenLastCalledWith('conversation:typing', {
    conversationId: 'conversation-1',
    active: false,
  });
});
