const Media = require('../models/Media');
const { uploadMediaToCloudinary } = require('../utils/cloudinary');
const logger = require('../utils/logger');


const uploadMedia = async (req, res) => {
    logger.info('Starting media upload');
    try {
        if (!req.file) {
            logger.error('No file found. Please add a file and try again');
            return res.status(400).json({
                success: false,
                message: 'No file found. Please add a file and try again'
            })
        }

        const { originalname, mimetype, buffer } = req.file;
        const userId = req.user.userId;

        logger.info(`File details: name=${originalname}, type=${mimetype}`);
        logger.info('Uploading to cloudinary starting...');

        const cloudinaryUploadResult = await uploadMediaToCloudinary(req.file);
        logger.info(`Cloudinary upload successfull. Public Id = ${cloudinaryUploadResult.public_id}`);

        const newlyCreatedMedia = new Media({
            publicId: cloudinaryUploadResult.public_id,
            originalName: originalname,
            mimeType: mimetype,
            url: cloudinaryUploadResult.secure_url,
            userId
        })

        await newlyCreatedMedia.save();

        return res.status(201).json({
            success: true,
            mediaId: newlyCreatedMedia._id,
            url: newlyCreatedMedia.url,
            message: 'Media uploaded successfully'
        })
    } catch (error) {
        logger.error('Error uploading media', error);
        res.status(500).json({
            success: false,
            message: "Error uploading media",
        });
    }
};


const getAllMedia = async (req, res) => {
    try {
        const result = await Media.find({});
        res.json({ result });
    } catch (error) {
        logger.error("Error fetching media's", error);
        res.status(500).json({
            success: false,
            message: "Error fetching media's"
        })
    }
}



module.exports = { uploadMedia, getAllMedia }