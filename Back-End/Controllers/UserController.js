const bcrypt = require("bcrypt");
const UserModel = require("../Models/User");
const jwt = require("jsonwebtoken");
const axios = require('axios');


const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await UserModel.findOne({ email });

  if (!user) {
    return res.status(400).json({ message: "Wrong Email" });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(400).json({ message: "Wrong password" });
  }

  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "3h" }
  );

  res.status(200).json({
    message: "Login successful",
    token,
    redirectTo: "/home"
  });
};


const logout = (req, res) => {
    try {
        res.clearCookie("token");
        res.setHeader("Authorization", "");
        return res.status(200).json({ message: "Déconnexion réussie" });
    } catch (error) {
        console.error("Logout error:", error);
        return res.status(500).json({ message: "Erreur serveur" });
    }
};
const signup = async (req, res) => {
    try {
        const { name, lastname, email, password, university, level } = req.body;

        // Validate required fields
        if (!name || !lastname || !email || !password || !university || !level) {
            return res.status(400).json({ message: "All fields are required" });
        }

        // Validate password length
        if (password.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters long" });
        }

        // Check if user already exists
        const existingUser = await UserModel.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "Email already registered" });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create new user
        const newUser = new UserModel({
            name,
            lastname,
            email,
            password: hashedPassword,
            university,
            level
        });

        // Save user to database
        await newUser.save();

        // Generate JWT token
        const token = jwt.sign(
            { id: newUser._id },
            process.env.JWT_SECRET,
            { expiresIn: "3h" }
        );

        // Respond with token and redirect
        res.status(201).json({ 
            token, 
            redirectTo: "/index",
            message: "User created successfully"
        });
    } catch (error) {
        console.error("Signup error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

const updateUserProfile = async (req, res) => {
    try {
        const { name, lastname, university, level } = req.body;
        const userId = req.user.id; // Assuming authMiddleware sets req.user from JWT

        // Find user
        const user = await UserModel.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // Update fields if provided
        if (name) user.name = name;
        if (lastname) user.lastname = lastname;
        if (university) user.university = university;
        if (level) user.level = level;

        // Save updated user
        await user.save();

        res.status(200).json({
            message: "Profile updated successfully",
            user: {
                name: user.name,
                lastname: user.lastname,
                email: user.email,
                university: user.university,
                level: user.level,
                image: user.image
            }
        });
    } catch (error) {
        console.error("Update profile error:", error);
        res.status(500).json({ message: "Server error" });
    }
};



const updateUserImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "No image file provided" });
        }

        const userId = req.user.id;
        const imagePath = req.file.path.replace(/\\/g, '/'); // Convert path for consistency

        const user = await UserModel.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // Update the image path (you might want to store just the filename or a relative path)
        user.image = imagePath;
        await user.save();

        res.status(200).json({
            message: "Profile image updated successfully",
            imageUrl: imagePath // Or construct a full URL if needed
        });
    } catch (error) {
        console.error("Update image error:", error);
        res.status(500).json({ message: "Server error" });
    }
};





const getProfile = async (req, res) => {
    try {
        const userId = req.user.id; // Assuming authMiddleware sets req.user from JWT

        // Find user
        const user = await UserModel.findById(userId).select('-password'); // Exclude password
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({
            message: "Profile retrieved successfully",
            user: {
                name: user.name,
                lastname: user.lastname,
                email: user.email,
                university: user.university,
                level: user.level,
                image: user.image
            }
        });
    } catch (error) {
        console.error("Get profile error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

module.exports = {
    login,
    logout,
     signup,
     getProfile ,
     updateUserProfile,
    updateUserImage
};