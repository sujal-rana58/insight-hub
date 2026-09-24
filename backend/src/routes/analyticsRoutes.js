import { Router } from "express";
import { z } from "zod";
import { validateRequest } from "../middleware/validateRequest.js";
import { authMiddleware, roleCheck } from "../middleware/authMiddleware.js";
import {
  getUserUsageSummary,
  getUserCostBreakdown,
  getTagAnalytics,
} from "../controllers/analyticsController.js";

const router = Router();

const userIdParamSchema = z.object({
  params: z.object({ userId: z.string().optional() }),
});

router.use(authMiddleware);

router.get("/usage", getUserUsageSummary);
router.get("/costs", validateRequest(userIdParamSchema), getUserCostBreakdown);
router.get("/costs/:userId", validateRequest(userIdParamSchema), roleCheck("ADMIN"), getUserCostBreakdown);
router.get("/tags", getTagAnalytics);

export default router;
