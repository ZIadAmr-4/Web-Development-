const express = require("express");
const mongoose = require("mongoose");
const Post = require("../models/post");

const router = express.Router();

function postResponse(post) {
  return { id: post.id, name: post.name, content: post.content };
}

function commentResponse(comment, postId) {
  return { id: comment.id, postId, comment: comment.comment };
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(404).json({ error: "Post not found" });
  }
  next();
});

router.get("/", async (req, res) => {
  const posts = await Post.find().select("-comments").sort("_id");
  res.json(posts.map(postResponse));
});

router.get("/:id", async (req, res) => {
  const post = await Post.findById(req.params.id).select("-comments");
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.json(postResponse(post));
});

router.post("/", async (req, res) => {
  const { name, title, content } = req.body ?? {};
  const postName = name ?? title;
  if (!hasText(postName) || !hasText(content)) {
    return res.status(400).json({ error: "name and content are required" });
  }

  const post = await Post.create({ name: postName, content });
  res.status(201).json(postResponse(post));
});

router.put("/:id", async (req, res) => {
  const { name, title, content } = req.body ?? {};
  const postName = name ?? title;
  const changes = {};
  if (postName !== undefined) {
    if (!hasText(postName)) {
      return res.status(400).json({ error: "name must be a non-empty string" });
    }
    changes.name = postName;
  }
  if (content !== undefined) {
    if (!hasText(content)) {
      return res.status(400).json({ error: "content must be a non-empty string" });
    }
    changes.content = content;
  }

  const post = await Post.findByIdAndUpdate(req.params.id, { $set: changes }, {
    new: true,
    runValidators: true,
  }).select("-comments");
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.json(postResponse(post));
});

router.delete("/:id", async (req, res) => {
  const result = await Post.deleteOne({ _id: req.params.id });
  if (result.deletedCount === 0) {
    return res.status(404).json({ error: "Post not found" });
  }
  res.status(204).end();
});

router.get("/:id/comments", async (req, res) => {
  const post = await Post.findById(req.params.id).select("comments");
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.json(post.comments.map((comment) => commentResponse(comment, post.id)));
});

router.post("/:id/comments", async (req, res) => {
  const { comment } = req.body ?? {};
  if (!hasText(comment)) {
    return res.status(400).json({ error: "comment is required" });
  }

  const newComment = { _id: new mongoose.Types.ObjectId(), comment };
  const result = await Post.updateOne(
    { _id: req.params.id },
    { $push: { comments: newComment } },
    { runValidators: true },
  );
  if (result.matchedCount === 0) {
    return res.status(404).json({ error: "Post not found" });
  }
  res.status(201).json({
    id: newComment._id.toString(),
    postId: req.params.id.toLowerCase(),
    comment,
  });
});

module.exports = router;
