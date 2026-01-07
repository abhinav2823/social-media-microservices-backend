const Post = require('../models/Post');
const logger = require('../utils/logger');
const { publishEvent } = require('../utils/rabbitmq');
const { validateCreatePost } = require('../utils/validation');

async function invalidatePostCache(req, input) {
    const cachedKey = `post:${input}`;
    await req.redisClient.del(cachedKey);

    const keys = await req.redisClient.keys("posts:*");
    if (keys.length > 0) {
        await req.redisClient.del(keys);
    }
}

const createPost = async (req, res) => {
    logger.info('Create Post Endpoint Hit')
    try {
        // validate post
        const { error } = validateCreatePost(req.body);
        if (error) {
            logger.warn('Validation error', error.details[0].message);
            return res.status(400).json({
                success: false,
                meessage: error.details[0].message,
            });
        }

        const { content, mediaIds } = req.body;
        const newlyCreatedPost = new Post({
            user: req.user.userId,
            content,
            mediaIds: mediaIds || [],
        })

        await newlyCreatedPost.save();

        await publishEvent('post.created', {
            postId: newlyCreatedPost._id.toString(),
            userId: newlyCreatedPost.user.toString(),
            content: newlyCreatedPost.content,
            createdAt: newlyCreatedPost.createdAt,
        });


        await invalidatePostCache(req, newlyCreatedPost._id.toString());
        logger.info('Post Created Successfully', newlyCreatedPost);
        res.status(201).json({
            success: true,
            message: 'Post Created Successfully',
        })

    } catch (error) {
        logger.error('Error creating post', error);
        res.status(500).json({
            success: false,
            message: 'Error creating post',
        })
    }
}

const getAllPosts = async (req, res) => {
    logger.info('Get All Posts Endpoint Hit');
    try {

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const startIndex = (page - 1) * limit;

        const cacheKey = `posts:${page}:${limit}`;
        const cachedPosts = await req.redisClient.get(cacheKey);

        if (cachedPosts) {
            return res.json(JSON.parse(cachedPosts));
        }

        const posts = await Post.find({})
            .sort({ createdAt: -1 })
            .skip(startIndex)
            .limit(limit);

        const totalNoOfPosts = await Post.countDocuments();

        const result = {
            posts,
            currentPage: page,
            totalPages: Math.ceil(totalNoOfPosts / limit),
            totalPosts: totalNoOfPosts
        }

        // save the posts in the cache
        await req.redisClient.setex(cacheKey, 300, JSON.stringify(result)); // 300 means 5 min

        return res.json(result);

    } catch (error) {
        logger.error('Error fetching posts', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching posts',
        })
    }
}

const getPost = async (req, res) => {
    logger.info('Get Post Endpoint Hit')
    try {
        const postId = req.params.id;
        const cacheKey = `post:${postId}`;
        const cachedPost = await req.redisClient.get(cacheKey);

        if (cachedPost) {
            return res.json(JSON.parse(cachedPost));
        }

        const singlePostById = await Post.findById(postId);

        if (!singlePostById) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
            })
        }

        await req.redisClient.setex(cacheKey, 3600, JSON.stringify(singlePostById));

        return res.json(singlePostById);

    } catch (error) {
        logger.error('Error fetching post', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching post',
        })
    }
}

const deletePost = async (req, res) => {
    logger.info('Delete Post Endpoint Hit')
    try {
        const post = await Post.findOneAndDelete({
            _id: req.params.id,
            user: req.user.userId
        })

        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found'
            })
        }

        //publish post delete event
        await publishEvent("post.deleted", {
            postId: post._id.toString(),
            userId: req.user.userId,
            mediaIds: post.mediaIds
        });


        await invalidatePostCache(req, req.params.id);
        return res.json({
            success: true,
            message: 'Post deleted successfully'
        })

    } catch (error) {
        logger.error('Error deleting posts', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting posts',
        })
    }
}

module.exports = { createPost, getAllPosts, getPost, deletePost };