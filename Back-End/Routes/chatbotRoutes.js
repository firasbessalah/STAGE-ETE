const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../Middlewares/UserValidation');
const chatbotController = require('../Controllers/chatbotController');

router.post('/ask', authMiddleware, chatbotController.askQuestion);
router.get('/conversations', authMiddleware, chatbotController.getUserConversations);
router.get('/conversation/latest', authMiddleware, chatbotController.getLatestConversation);
router.get('/conversation/:id', authMiddleware, chatbotController.getConversation);

module.exports = router;