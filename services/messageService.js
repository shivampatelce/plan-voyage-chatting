const MessageModel = require('../models/MessageModel');

const addNewMessage = async (message) => {
  return await MessageModel.create(message);
};

const getMessages = async (tripId, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;

  const totalMessages = await MessageModel.countDocuments({ tripId });

  const messages = await MessageModel.find({ tripId })
    .sort({ timestamp: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const hasMore = skip + messages.length < totalMessages;

  return {
    messages,
    totalMessages,
    hasMore,
  };
};

module.exports = { addNewMessage, getMessages };
