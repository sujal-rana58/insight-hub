const Note = require("../models/Note");
const { AppError } = require("../middleware/errorMiddleware");

async function getNotes(req, res, next) {
  try {
    const { page = 1, limit = 20, tag, search } = req.query;
    const query = { userId: req.user.id };

    if (tag) query.tags = tag;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { content: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [notes, total] = await Promise.all([
      Note.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Note.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: {
        notes,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getNoteById(req, res, next) {
  try {
    const note = await Note.findOne({ _id: req.params.id, userId: req.user.id });
    if (!note) throw new AppError("Note not found", 404);
    res.status(200).json({ success: true, data: note });
  } catch (err) {
    next(err);
  }
}

async function createNote(req, res, next) {
  try {
    const { title, content, tags, aiStructuredOutput } = req.body;
    const note = await Note.create({
      userId: req.user.id,
      title,
      content,
      tags: tags || [],
      aiStructuredOutput: aiStructuredOutput || {},
    });
    res.status(201).json({ success: true, data: note });
  } catch (err) {
    next(err);
  }
}

async function updateNote(req, res, next) {
  try {
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!note) throw new AppError("Note not found", 404);
    res.status(200).json({ success: true, data: note });
  } catch (err) {
    next(err);
  }
}

async function deleteNote(req, res, next) {
  try {
    const note = await Note.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!note) throw new AppError("Note not found", 404);
    res.status(200).json({ success: true, message: "Note deleted" });
  } catch (err) {
    next(err);
  }
}

module.exports = { getNotes, getNoteById, createNote, updateNote, deleteNote };
