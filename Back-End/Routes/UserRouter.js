const express = require('express');
const { logout , login,signup,     updateUserProfile,getProfile,updateUserImage} = require('../Controllers/UserController');
const UserModel = require('../Models/User');
const router = express.Router();
const { authMiddleware } = require('../Middlewares/UserValidation');
const multer = require('multer');
const OpenAI = require("openai");

const upload = require('../Config/upload');

module.exports = router;
router.post("/login", login);
router.post("/logout", logout);
router.post('/signup',signup);
router.put('/profile', authMiddleware,updateUserProfile,
);


router.get('/profile', authMiddleware,getProfile);
// Temporary t
router.put('/profile/image', 
    authMiddleware, 
    upload.single('image'), // 'image' is the field name in the form
    updateUserImage
);


//////////////////////////////////////////////////////////


// Update task image (with file upload)





module.exports = router;