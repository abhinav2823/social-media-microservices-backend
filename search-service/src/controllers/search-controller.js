const Search = require("../models/Search");
const logger = require("../utils/logger")



const searchPostController = async (req, res) => {
    logger.info('Search Endpoint Hit');
    try {
        const { query } = req.query;

        // const result = await Search.find(
        //     {
        //         $text: { $search: query },
        //     },
        //     {
        //         score: { $meta: "textScore" },
        //     }
        // ).sort({ score: { $meta: "textScore" } }).limit(10);

        const result = await Search.find({
            content: { $regex: query, $options: "i" }
        }).limit(10);

        return res.json(result)

    } catch (error) {
        logger.error("Error while searching post", error);
        res.status(500).json({
            success: false,
            message: 'Error while searching post',
        });
    }
}

module.exports = { searchPostController };