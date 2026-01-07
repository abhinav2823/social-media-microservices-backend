const Search = require("../models/Search");
const logger = require("../utils/logger");


async function handlePostCreated(event) {
    try {
        const newSearchPost = new Search({
            postId: event.postId,
            userId: event.userId,
            content: event.content,
            createdAt: event.createdAt,
        });

        await newSearchPost.save();
        logger.info(`Search Post created for PostID: ${event.postId}, New Search Post Id: ${newSearchPost._id.toString()}`);

    } catch (e) {
        logger.error("Error handling search post creation event");
    }
};


async function handlePostDeleted(event) {
    try {
        await Search.findOneAndDelete({ postId: event.postId });
        logger.info(`Search Post deleted for PostId: ${event.postId}`);

    } catch (error) {
        logger.error("Error handling post deletion event");
    }
}


module.exports = { handlePostCreated, handlePostDeleted };