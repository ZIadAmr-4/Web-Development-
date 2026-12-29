// Express app for the mini-twitter REST API using MongoDB (Mongoose).
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

app.use(express.json());
app.use(cors({ origin: process.env.CLIENT_URL || "*" }));

const postSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    content: { type: String, required: true },
  },
  {
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
      },
    },
  }
);

const commentSchema = new mongoose.Schema(
  {
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
    },
    comment: { type: String, required: true },
  },
  {
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.postId = ret.postId.toString();
        delete ret._id;
        delete ret.__v;
      },
    },
  }
);

const Post = mongoose.model("Post", postSchema);
const Comment = mongoose.model("Comment", commentSchema);

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Read all posts
app.get("/posts", async (req, res) => {
  try {
    const posts = await Post.find();
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read one post
app.get("/posts/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ error: "Post not found" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload a post
app.post("/posts", async (req, res) => {
  try {
    const body = req.body ?? {};
    // The frontend sends { name, content }; accept `title` too.
    const name = body.name ?? body.title;
    const { content } = body;
    if (!name || !content) {
      return res.status(400).json({ error: "name and content are required" });
    }
    const post = await Post.create({ name, content });
    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Edit a post
app.put("/posts/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ error: "Post not found" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });

    const body = req.body ?? {};
    const name = body.name ?? body.title;
    const { content } = body;
    if (name !== undefined) post.name = name;
    if (content !== undefined) post.content = content;
    await post.save();
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a post (and its comments)
app.delete("/posts/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ error: "Post not found" });
    }
    const removed = await Post.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ error: "Post not found" });

    await Comment.deleteMany({ postId: removed._id });
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read a post's comments
app.get("/posts/:id/comments", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ error: "Post not found" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });

    const comments = await Comment.find({ postId: post._id });
    res.json(comments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a comment to a post
app.post("/posts/:id/comments", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ error: "Post not found" });
    }
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });

    const { comment } = req.body ?? {};
    if (!comment) {
      return res.status(400).json({ error: "comment is required" });
    }

    const newComment = await Comment.create({ postId: post._id, comment });
    res.status(201).json(newComment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = app;
