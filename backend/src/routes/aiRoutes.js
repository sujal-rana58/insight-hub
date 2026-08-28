const { Router } = require("express");
const { z } = require("zod");
const { validateRequest } = require("../middleware/validateRequest");
const { authMiddleware } = require("../middleware/authMiddleware");
const { analyzeNote, streamAnalyze } = require("../controllers/aiController");
const { strictLimiter } = require("../middleware/rateLimiter");

const router = Router();

const analyzeSchema = z.object({
  body: z.object({
    text: z.string().min(10, "Text must be at least 10 characters").max(8000),
  }),
});

router.use(authMiddleware);
router.use(strictLimiter);

router.post("/analyze", validateRequest(analyzeSchema), analyzeNote);
router.post("/stream", validateRequest(analyzeSchema), streamAnalyze);

module.exports = router;
