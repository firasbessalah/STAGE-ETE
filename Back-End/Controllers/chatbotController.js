const axios = require('axios');
const mongoose = require('mongoose');
const Conversation = require('../Models/Conversation');
const User = require('../Models/User');

// Ask question method that handles both program and general responses
exports.askQuestion = async (req, res) => {
    try {
        const { question, conversationId } = req.body;
        const userId = req.user.id;

        // Validate inputs
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({ success: false, error: 'Invalid user ID' });
        }

        if (!question || question.trim() === "") {
            return res.status(400).json({ success: false, error: 'Question is required' });
        }

        // Verify user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        // Call Python Flask API with Hugging Face integration
        let pythonResponse;
        try {
            pythonResponse = await axios.post('http://127.0.0.1:5001/search', { 
                question 
            }, { 
                timeout: 15000 // 15 second timeout
            });
        } catch (error) {
            console.error("Python API error:", error.message);
            
            // Fallback response if API is down
            const fallbackResponse = getFallbackResponse(question);
            return saveAndReturnResponse(
                fallbackResponse, 
                [], 
                'general', 
                question, 
                userId, 
                conversationId, 
                res
            );
        }

        const { message, programs, error: apiError } = pythonResponse.data;

        if (apiError) {
            console.error("API returned error:", apiError);
            const fallbackResponse = getFallbackResponse(question);
            return saveAndReturnResponse(
                fallbackResponse, 
                [], 
                'general', 
                question, 
                userId, 
                conversationId, 
                res
            );
        }

        if (!message) {
            const fallbackResponse = "I couldn't process your request. Please try again.";
            return saveAndReturnResponse(
                fallbackResponse, 
                [], 
                'general', 
                question, 
                userId, 
                conversationId, 
                res
            );
        }

        // Determine response type based on the presence of programs
        const isProgramResponse = programs && Array.isArray(programs) && programs.length > 0;
        const responseType = isProgramResponse ? 'program' : 'general';

        // For program responses, format nicely
        const formattedAnswer = isProgramResponse 
            ? formatProgramAnswer(message, programs) 
            : message;

        return saveAndReturnResponse(
            formattedAnswer, 
            programs || [], 
            responseType, 
            question, 
            userId, 
            conversationId, 
            res
        );

    } catch (error) {
        console.error("Error in askQuestion:", error);
        
        // Final fallback in case of unexpected errors
        const fallbackResponse = "I'm experiencing technical difficulties. Please try again in a moment.";
        return saveAndReturnResponse(
            fallbackResponse, 
            [], 
            'general', 
            question, 
            userId, 
            conversationId, 
            res
        );
    }
};

// Helper function to save conversation and return response
async function saveAndReturnResponse(answer, programs, responseType, question, userId, conversationId, res) {
    try {
        // Handle conversation
        let conversation;
        if (conversationId) {
            conversation = await Conversation.findOne({ _id: conversationId, user: userId });
            if (!conversation) {
                return res.status(404).json({ success: false, error: 'Conversation not found' });
            }
        } else {
            // Find or create conversation
            conversation = await Conversation.findOne({ user: userId }).sort({ updatedAt: -1 });
            
            if (!conversation) {
                conversation = new Conversation({ user: userId, questions: [] });
            }
        }

        // Extract mentioned program and country for metadata
        let mentionedProgram = undefined;
        let mentionedCountry = undefined;
        
        if (programs.length > 0) {
            mentionedProgram = programs[0].name;
            mentionedCountry = programs[0].country;
        } else {
            // Try to extract country from question for general responses
            const countryMatch = question.match(/\b(france|spain|germany|italy|usa|canada|uk|japan|china|australia|argentina|brazil|mexico)\b/i);
            if (countryMatch) {
                mentionedCountry = countryMatch[0];
            }
        }

        // Add question/answer pair
        conversation.questions.push({
            questionText: question,
            answerText: answer,
            timestamp: new Date(),
            programMentioned: mentionedProgram,
            countryMentioned: mentionedCountry,
            sentimentScore: responseType === 'program' ? 0.8 : 0.5,
            responseType: responseType
        });

        await conversation.save();

        // Update user's conversations if new conversation
        if (!conversationId) {
            await User.findByIdAndUpdate(userId, { 
                $addToSet: { conversations: conversation._id } 
            });
        }

        res.json({ 
            success: true, 
            answer: answer,
            conversationId: conversation._id,
            programs: programs,
            responseType: responseType
        });

    } catch (saveError) {
        console.error("Error saving conversation:", saveError);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to save conversation',
            answer: answer // Still return the answer even if saving failed
        });
    }
}

// Fallback response generator
function getFallbackResponse(question) {
    const lowerQuestion = question.toLowerCase();
    
    // Greetings
    if (lowerQuestion.includes('hello') || lowerQuestion.includes('hi') || lowerQuestion.includes('hey')) {
        return "👋 Hello! I'm here to help you find international mobility programs. How can I assist you today?";
    }
    
    // Thanks
    if (lowerQuestion.includes('thank')) {
        return "You're welcome! 😊 Let me know if you need more information about mobility programs.";
    }
    
    // Program-related questions
    if (lowerQuestion.includes('program') || lowerQuestion.includes('country') || lowerQuestion.includes('study')) {
        return "I specialize in international mobility programs. Could you ask me about programs available in specific countries or types of international opportunities?";
    }
    
    // General questions
    return "I'm designed to help with international mobility programs. Your question seems general. Could you ask me about study abroad programs, work exchanges, or international internships?";
}

// Helper method to format program answer
function formatProgramAnswer(message, programs) {
    if (!programs || programs.length === 0) {
        return "😔 No programs found for your search. Try asking differently.";
    }

    let friendlyAnswer = `📚 ${message}\n`;
    programs.forEach((prog, i) => {
        friendlyAnswer += `\n${i + 1}️⃣ *${prog.name || 'Unknown Program'}*`;
        friendlyAnswer += `\n   📌 Conditions: ${prog.conditions || 'Not specified'}`;
        friendlyAnswer += `\n   🌍 Country: ${prog.country || 'Not specified'}\n`;
    });

    return friendlyAnswer;
}

// Get all conversations for a user
exports.getUserConversations = async (req, res) => {
    try {
        const userId = req.user.id;
        
        const conversations = await Conversation.find({ user: userId })
            .sort({ updatedAt: -1 })
            .select('questions updatedAt')
            .lean();

        const formattedConversations = conversations.map(conv => ({
            id: conv._id,
            title: conv.questions.length > 0 
                ? generateConversationTitle(conv.questions[0].questionText)
                : 'New Conversation',
            lastMessage: conv.questions.length > 0 
                ? conv.questions[conv.questions.length - 1].questionText 
                : '',
            updatedAt: conv.updatedAt,
            messageCount: conv.questions.length
        }));

        res.json({ success: true, conversations: formattedConversations });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
};

// Helper to generate conversation titles
function generateConversationTitle(question) {
    if (!question) return 'New Conversation';
    
    // Shorten the question for the title
    const shortened = question.substring(0, 30);
    return shortened + (question.length > 30 ? '...' : '');
}

// Get specific conversation with enhanced data
exports.getConversation = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const conversation = await Conversation.findOne({ 
            _id: id, 
            user: userId 
        }).lean();

        if (!conversation) {
            return res.status(404).json({ success: false, error: 'Conversation not found' });
        }

        // Enhance conversation data with analytics
        const enhancedConversation = {
            ...conversation,
            stats: {
                totalMessages: conversation.questions.length,
                programResponses: conversation.questions.filter(q => q.responseType === 'program').length,
                generalResponses: conversation.questions.filter(q => q.responseType === 'general').length,
                countriesMentioned: [...new Set(conversation.questions.map(q => q.countryMentioned).filter(Boolean))]
            }
        };

        res.json({ success: true, conversation: enhancedConversation });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
};

// Get latest conversation
exports.getLatestConversation = async (req, res) => {
    try {
        const userId = req.user.id;

        const conversation = await Conversation.findOne({ user: userId })
            .sort({ updatedAt: -1 })
            .lean();

        res.json({ 
            success: true, 
            conversation: conversation || null 
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
};

// Delete conversation
exports.deleteConversation = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const result = await Conversation.deleteOne({ 
            _id: id, 
            user: userId 
        });

        if (result.deletedCount === 0) {
            return res.status(404).json({ success: false, error: 'Conversation not found' });
        }

        // Remove from user's conversations array
        await User.findByIdAndUpdate(userId, {
            $pull: { conversations: id }
        });

        res.json({ success: true, message: 'Conversation deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
};

// New method to get conversation statistics
exports.getConversationStats = async (req, res) => {
    try {
        const userId = req.user.id;

        const stats = await Conversation.aggregate([
            { $match: { user: mongoose.Types.ObjectId(userId) } },
            {
                $project: {
                    programCount: {
                        $size: {
                            $filter: {
                                input: "$questions",
                                as: "question",
                                cond: { $eq: ["$$question.responseType", "program"] }
                            }
                        }
                    },
                    generalCount: {
                        $size: {
                            $filter: {
                                input: "$questions",
                                as: "question",
                                cond: { $eq: ["$$question.responseType", "general"] }
                            }
                        }
                    },
                    totalQuestions: { $size: "$questions" }
                }
            },
            {
                $group: {
                    _id: null,
                    totalConversations: { $sum: 1 },
                    totalProgramResponses: { $sum: "$programCount" },
                    totalGeneralResponses: { $sum: "$generalCount" },
                    totalQuestions: { $sum: "$totalQuestions" }
                }
            }
        ]);

        res.json({ 
            success: true, 
            stats: stats.length > 0 ? stats[0] : {
                totalConversations: 0,
                totalProgramResponses: 0,
                totalGeneralResponses: 0,
                totalQuestions: 0
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
};