const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    await mongoose.connect(
      'mongodb+srv://shivampatel:XGAehuRPsrKM9tVd@cluster0.ztc91.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0',
      { useNewUrlParser: true }
    );
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
