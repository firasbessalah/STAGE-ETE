const mongoose = require('mongoose');
const Schema = mongoose.Schema;
const options = { discriminatorKey: 'kid' };

const UserSchema = new Schema({
    name: {
        type: String,
        required: true,
    },
    lastname: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
    },
    password: {
        type: String,
        required: true,
        minlength: 8,
    },
    university: {
        type: String,
        required: true,
    },
    level: {
        type: String,
        required: true,
    },
    image: {
        type: String,
        default: ''
    },
    conversations: [{
        type: Schema.Types.ObjectId,
        ref: 'Conversation'
    }]
}, options);

const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
module.exports = UserModel;