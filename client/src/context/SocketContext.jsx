import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { AuthContext } from './AuthContext';
import { getToken } from '../lib/api';

export const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const [socket, setSocket] = useState(null);

  // Use a ref for the socket instance so cleanup always gets the latest one
  const socketRef = useRef(null);

  // Derive a stable identity string — only reconnect when the user actually changes
  const userId  = user?._id || user?.id || null;
  const hasUser = Boolean(userId);

  useEffect(() => {
    const token = user?.token || getToken();

    if (!hasUser || !token) {
      // User logged out — disconnect and clear
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
      return;
    }

    // Already connecting/connected for this user — do nothing
    if (socketRef.current) return;

    const instance = io(
      import.meta.env.VITE_API_BASE_URL || 'http://localhost:5004',
      {
        auth: { token },
        // Reconnect automatically with back-off
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      },
    );

    socketRef.current = instance;
    setSocket(instance);

    instance.on('connect', () => {
      // Refresh state ref so context consumers see the connected socket
      setSocket(instance);
    });

    instance.on('connect_error', (err) => {
      console.error('[Socket] Connection error:', err.message);
    });

    return () => {
      instance.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]); // ← only reconnect when the actual user ID changes

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
