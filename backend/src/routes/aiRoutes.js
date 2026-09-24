import { Router } from "express";
import { z } from "zod";
import { validateRequest } from "../middleware/validateRequest.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { analyzeNote, streamAnalyze } from "../controllers/aiController.js";
import { strictLimiter } from "../middleware/rateLimiter.js";

const router = Router();

const analyzeSchema = z.object({
  body: z.object({
    text: z.string().min(5, "Text must be at least 5 characters").max(8000),
  }),
});

router.use(authMiddleware);
router.use(strictLimiter);

router.post("/analyze", validateRequest(analyzeSchema), analyzeNote);
router.post("/stream", validateRequest(analyzeSchema), streamAnalyze);

export default router;
