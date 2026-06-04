const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('./modules/user/user.model');
const { registerCallHandler } = require('./modules/call/call.handler');

let io;

const initSocket = (server) => {
  const allowedOrigins = [process.env.FRONTEND_URL].filter(Boolean);
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const isLocal = origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:');
        if (isLocal || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS blocked this request from the origin.'));
      },
      credentials: true,
    },
  });

  // Authentication Middleware
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'tradafy_super_secret_fallback');
      const user = await User.findById(decoded.id).select('-password -__v').lean();
      
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }
      
      socket.user = user;
      next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    // console.log(`Socket connected: ${socket.id} (User: ${socket.user._id})`);

    // Join the user's personal room for direct user notifications if needed
    socket.join(`user_${socket.user._id}`);

    // Join a specific deal room
    socket.on('join_deal', (dealId) => {
      // In a more complex setup, we would query the DB to ensure `socket.user.id` is a participant in `dealId`.
      // For operational simplicity, we rely on the frontend only joining if they have access to the deal workspace.
      socket.join(`deal_${dealId}`);
      // console.log(`User ${socket.user.id} joined deal room: deal_${dealId}`);
    });

    socket.on('leave_deal', (dealId) => {
      socket.leave(`deal_${dealId}`);
    });

    // Register WebRTC call signaling events
    registerCallHandler(socket, io);

    socket.on('disconnect', () => {
      // console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
};

module.exports = { initSocket, getIO };
