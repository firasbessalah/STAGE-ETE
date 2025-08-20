const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ConversationSchema = new Schema({
    user: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    questions: [{
        questionText: {
            type: String,
            required: true
        },
        answerText: {
            type: String,
            required: true
        },
        timestamp: {
            type: Date,
            default: Date.now
        },
        programMentioned: {
            type: String
        },
        countryMentioned: {
            type: String
        },
        sentimentScore: {
            type: Number
        }
    }],
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Update the updatedAt field on save
ConversationSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.models.Conversation || mongoose.model('Conversation', ConversationSchema);