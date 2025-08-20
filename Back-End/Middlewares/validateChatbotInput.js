// middleware/validateChatbotInput.js
const Joi = require('joi');

exports.validateChatbotInput = (req, res, next) => {
  const schema = Joi.object({
    question: Joi.string().min(3).max(500).required(),
    answer: Joi.string().min(1).max(2000).required()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ 
      success: false,
      error: error.details[0].message 
    });
  }
  next();
};