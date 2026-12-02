import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, UserRole } from '../types';
import { dbStore } from '../services/dbStore';

interface AuthContextType {
  currentUser: User;
  switchUser: (user: User) => void;
  users: User[];
  canEdit: boolean;
  isAdmin: boolean;
  isAccounts: boolean;
  isAuditor: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User>(dbStore.getCurrentUser());
  const [users, setUsers] = useState<User[]>(dbStore.getUsers());

  useEffect(() => {
    const unsub = dbStore.subscribe(() => {
      setCurrentUser(dbStore.getCurrentUser());
      setUsers(dbStore.getUsers());
    });
    return unsub;
  }, []);

  const switchUser = (user: User) => {
    dbStore.setCurrentUser(user);
    setCurrentUser(user);
  };

  const role = currentUser.role;
  const isAdmin = role === 'admin';
  const isAccounts = role === 'accounts';
  const isAuditor = role === 'auditor';
  const canEdit = isAdmin || isAccounts;

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        switchUser,
        users,
        canEdit,
        isAdmin,
        isAccounts,
        isAuditor,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
