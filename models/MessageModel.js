const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  userId: String,
  message: String,
  timestamp: { type: Date, default: Date.now },
  tripId: String,
});

const MessageModel = mongoose.model('Message', messageSchema);

module.exports = MessageModel;
