const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { handleUserStatus, offlineUser } = require('./services/handleStatus');
const connectDB = require('./util/db');
const { addNewMessage, getMessages } = require('./services/messageService');

const PORT = 3000;
const app = express();
const server = http.createServer(app);

// Connect to MongoDB
connectDB();

app.use(
  cors({
    origin: 'https://plan-voyage.vercel.app',
    methods: ['GET', 'POST'],
    credentials: true,
  })
);

app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: 'https://plan-voyage.vercel.app',
    methods: ['GET', 'POST'],
  },
});

app.get('/messages/:tripId', async (req, res) => {
  const { tripId } = req.params;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;

  try {
    const { messages, totalMessages, hasMore } = await getMessages(
      tripId,
      page,
      limit
    );
    return res.send({ data: { messages, totalMessages, hasMore } });
  } catch (error) {
    console.error('Error while fetching messages:', error);
    return res.status(500).send({ error: 'Failed to fetch messages' });
  }
});

// Online users for chatting app
let onlineUsers = [];
const callRooms = {};
const locationSharing = {};

io.on('connection', (socket) => {
  // Chatting
  socket.on('online', (arg) => {
    onlineUsers = handleUserStatus(arg, socket, onlineUsers);
  });

  socket.on('sendMessage', async (newMessage) => {
    await addNewMessage(newMessage).then(() => {
      const socketIds = onlineUsers
        .filter((user) => user.tripId === newMessage.tripId)
        .map(({ socketId }) => socketId);
      socketIds.forEach((id) => {
        socket.to(id).emit('newMessage', newMessage);
      });
    });
  });

  socket.on('disconnect', () => {
    onlineUsers = offlineUser(socket, onlineUsers);
  });

  // Group call
  socket.on('joinCall', ({ tripId, userId }) => {
    socket.join(tripId);
    callRooms[tripId] = callRooms[tripId] || [];
    callRooms[tripId].push({ socketId: socket.id, userId });

    // Send existing users to the new user
    const otherUsers = callRooms[tripId].filter(
      ({ socketId }) => socketId !== socket.id
    );
    socket.emit('allUsers', otherUsers);

    // Notify others
    socket.to(tripId).emit('newJoinedUser', { socketId: socket.id, userId });

    // Forward offer/answer/ice-candidate
    socket.on('offer', ({ target, offer }) => {
      io.to(target).emit('offer', { sender: socket.id, offer });
    });

    socket.on('answer', ({ target, answer }) => {
      io.to(target).emit('answer', { sender: socket.id, answer });
    });

    socket.on('iceCandidate', ({ target, candidate }) => {
      io.to(target).emit('iceCandidate', { sender: socket.id, candidate });
    });

    socket.on('disconnectCall', () => {
      callRooms[tripId] = callRooms[tripId]?.filter(
        ({ socketId }) => socketId !== socket.id
      );

      if (callRooms[tripId].length === 0) {
        delete callRooms[tripId];
      }
      socket.to(tripId).emit('userDisconnected', socket.id);
    });
  });

  // Location sharing
  socket.on('locationSharing', ({ tripId, userId }) => {
    socket.join(tripId); // reuse trip room

    // location of previously connected users.
    socket.emit('initialLocations', locationSharing[tripId]);

    socket.on('updateLocation', ({ position }) => {
      if (locationSharing && locationSharing[tripId]) {
        const userLocation = locationSharing[tripId].find(
          (location) => location.userId === userId
        );

        if (userLocation) {
          locationSharing[tripId] = locationSharing[tripId].map((location) =>
            location.userId === userId
              ? { ...location, position }
              : { ...location }
          );
        } else {
          locationSharing[tripId].push({
            socketId: socket.id,
            position,
            userId,
          });
        }
      } else {
        locationSharing[tripId] = locationSharing[tripId] || [];

        locationSharing[tripId].push({
          socketId: socket.id,
          position,
          userId,
        });
      }
      socket.to(tripId).emit('updatedLocations', locationSharing[tripId]);
    });

    socket.on('stopLocationSharing', () => {
      locationSharing[tripId] = locationSharing[tripId]?.filter(
        ({ socketId }) => socketId !== socket.id
      );
      if (
        locationSharing &&
        locationSharing[tripId] &&
        locationSharing[tripId].length === 0
      ) {
        delete locationSharing[tripId];
      }

      socket.to(tripId).emit('updatedLocations', locationSharing[tripId]);
    });
  });
});

const updateLocation = (socket, tripId, locationSharing, userId) => {
  // Broadcast to other users in the same trip
  socket.to(tripId).emit('locationUpdate', {
    socketId: socket.id,
    position: locationSharing[tripId],
    tripId,
    userId,
  });
};

server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
