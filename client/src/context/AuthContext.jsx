import { createContext, useContext } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMe, useAuthAction } from '../hooks/useAuthQueries.js';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const query = useMe();
  const client = useQueryClient();
  const logout = useAuthAction('logout');
  const acceptUser = (user) => {
    client.removeQueries({
      predicate: (query) => query.queryKey[0] !== 'config' && query.queryKey[0] !== 'auth',
    });
    client.setQueryData(['auth', 'me'], user);
  };
  const signOut = async () => {
    try {
      await logout.mutateAsync();
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    acceptUser(null);
  };
  return (
    <AuthContext.Provider
      value={{
        user: query.data,
        loading: query.isPending,
        error: query.error,
        retry: query.refetch,
        acceptUser,
        signOut,
        signingOut: logout.isPending,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
