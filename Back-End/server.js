const express = require('express');
const app = express();
const path = require('path');
const cors = require('cors');
require('dotenv').config();

// Database connection
require('./Config/db');

// Middlewares
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cors());

// Static files - Serve under /auth/uploads
app.use('/auth/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
const UserRouter = require('./Routes/UserRouter');
app.use('/auth', UserRouter);

const ChatRouter = require('./Routes/chatbotRoutes');
app.use('/chat', ChatRouter);


// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Uploads directory: ${path.join(__dirname, 'uploads')}`);
});