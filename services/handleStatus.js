const handleUserStatus = ({ userId, tripId }, socket, onlineUsers) => {
  onlineUsers = onlineUsers.filter((user) => userId !== user.userId);

  onlineUsers.push({ userId, tripId, socketId: socket.id });

  socket.emit('onlineUsers', onlineUsers);
  socket.broadcast.emit('onlineUsers', onlineUsers);
  return onlineUsers;
};

const offlineUser = (socket, onlineUsers) => {
  onlineUsers = onlineUsers.filter((user) => user.socketId !== socket.id);
  socket.broadcast.emit('onlineUsers', onlineUsers);
  return onlineUsers;
};

module.exports = { handleUserStatus, offlineUser };
