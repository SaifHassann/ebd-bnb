import { createContext, useContext } from 'react';
export const UnreadContext = createContext({ count: 0, messages: 0, total: 0, socketRef: null });
export const useUnread = () => useContext(UnreadContext);
