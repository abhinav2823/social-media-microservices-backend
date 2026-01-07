const generateToken = require('../utils/generateToken');
const logger = require('../utils/logger');
const { validateRegistration, validateLogin } = require('../utils/validation');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');



// user registration
const registerUser = async (req, res) => {
    logger.info("Registration Endpoint Hit");
    try {
        //validate the schema
        const { error } = validateRegistration(req.body);
        if (error) {
            logger.warn("Validation Error", error.details[0].message);
            return res.status(400).json({
                success: false,
                message: error.details[0].message,
            });
        }

        const { username, email, password } = req.body;

        let user = await User.findOne({ $or: [{ email }, { username }] });
        if (user) {
            logger.warn("User Already Exists");
            return res.status(400).json({
                success: false,
                message: "User Already Exists"
            });
        }

        user = new User({ username, email, password });
        await user.save();
        logger.info("User Saved Successfully", user._id);

        const { accessToken, refreshToken } = await generateToken(user);

        res.status(201).json({
            success: true,
            message: "User Registered Successfully",
            accessToken,
            refreshToken,
        })

    } catch (e) {
        logger.error("Registration Error Occured", e);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
        })
    }
}


// login a user
const loginUser = async (req, res) => {
    logger.info("Login Endpoint Hit");
    try {
        const { error } = validateLogin(req.body);
        if (error) {
            logger.warn("Validation Error", error.details[0].message);
            return res.status(400).json({
                success: false,
                message: error.details[0].message,
            });
        }

        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) {
            logger.warn("Invalid User");
            return res.status(400).json({
                success: false,
                message: "Invalid Credentials",
            });
        }

        const isValidPassword = await user.comparePassword(password);
        if (!isValidPassword) {
            logger.warn("Invalid Password");
            return res.status(400).json({
                success: false,
                message: "Invalid Password",
            });
        }

        const { accessToken, refreshToken } = await generateToken(user);
        res.status(200).json({
            success: true,
            message: "User Logged In Successfully",
            accessToken,
            refreshToken,
            userId: user._id,
        })

    } catch (e) {
        logger.error("Login Error Occured", e);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
        })
    }
}


const refreshTokenController = async (req, res) => {
    logger.info("Refresh Token Endpoint Hit");
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            logger.warn("No Refresh Token Provided");
            return res.status(400).json({
                success: false,
                message: "No Refresh Token Provided",
            });
        }

        const storedToken = await RefreshToken.findOne({ token: refreshToken });

        if (!storedToken || storedToken.expiryDate < Date.now()) {
            logger.warn("Invalid or Expired Refresh Token");
            return res.status(403).json({
                success: false,
                message: "Invalid or Expired Refresh Token",
            });
        }

        const user = await User.findById(storedToken.userId);
        if (!user) {
            logger.warn("User Not Found for Given Refresh Token");
            return res.status(404).json({
                success: false,
                message: "User Not Found",
            });
        }

        const { accessToken: newAccessToken, refreshToken: newRefreshToken } = await generateToken(user);

        // delete old refresh token and save the new one
        await RefreshToken.deleteOne({ _id: storedToken._id });

        res.status(200).json({
            success: true,
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
        });

    } catch (e) {
        logger.error("Refresh Token Error Occured", e);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
        })
    }
}

const logoutUser = async (req, res) => {
    logger.info("Logout Endpoint Hit");
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            logger.warn("No Refresh Token Provided");
            return res.status(400).json({
                success: false,
                message: "No Refresh Token Provided",
            });
        }

        await RefreshToken.deleteOne({ token: refreshToken });
        logger.info("Refresh Token Deleted Successfully for logout");
        res.status(200).json({
            success: true,
            message: "User Logged Out Successfully",
        });

    } catch (e) {
        logger.error("Logout Error Occured", e);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
        })
    }
}







module.exports = { registerUser, loginUser, refreshTokenController, logoutUser };