const mongoose = require("mongoose");

const NoteSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },
    tags: {
      type: [String],
      index: true,
    },
    aiStructuredOutput: {
      summary: { type: String, default: "" },
      actionItems: { type: [String], default: [] },
      sentiment: {
        type: String,
        enum: ["positive", "neutral", "negative"],
        default: "neutral",
      },
      priority: {
        type: String,
        enum: ["LOW", "MEDIUM", "HIGH"],
        default: "MEDIUM",
      },
    },
  },
  { timestamps: true }
);

NoteSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Note", NoteSchema);
