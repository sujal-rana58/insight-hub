const { Router } = require("express");
const { z } = require("zod");
const { validateRequest } = require("../middleware/validateRequest");
const { authMiddleware } = require("../middleware/authMiddleware");
const { getNotes, getNoteById, createNote, updateNote, deleteNote } = require("../controllers/notesController");

const router = Router();

const noteSchema = z.object({
  body: z.object({
    title: z.string().min(1, "Title is required").max(200),
    content: z.string().min(1, "Content is required"),
    tags: z.array(z.string()).optional(),
    aiStructuredOutput: z
      .object({
        summary: z.string().optional(),
        actionItems: z.array(z.string()).optional(),
        sentiment: z.enum(["positive", "neutral", "negative"]).optional(),
        priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
      })
      .optional(),
  }),
});

const noteUpdateSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200).optional(),
    content: z.string().min(1).optional(),
    tags: z.array(z.string()).optional(),
    aiStructuredOutput: z
      .object({
        summary: z.string().optional(),
        actionItems: z.array(z.string()).optional(),
        sentiment: z.enum(["positive", "neutral", "negative"]).optional(),
        priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
      })
      .optional(),
  }),
  params: z.object({ id: z.string() }),
});

const paramsSchema = z.object({
  params: z.object({ id: z.string() }),
});

router.use(authMiddleware);

router.get("/", getNotes);
router.get("/:id", validateRequest(paramsSchema), getNoteById);
router.post("/", validateRequest(noteSchema), createNote);
router.put("/:id", validateRequest(noteUpdateSchema), updateNote);
router.delete("/:id", validateRequest(paramsSchema), deleteNote);

module.exports = router;
