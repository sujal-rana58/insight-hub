const { Router } = require("express");
const { z } = require("zod");
const { validateRequest } = require("../middleware/validateRequest");
const { authMiddleware, roleCheck } = require("../middleware/authMiddleware");
const {
  getUserUsageSummary,
  getUserCostBreakdown,
  getTagAnalytics,
} = require("../controllers/analyticsController");

const router = Router();

const userIdParamSchema = z.object({
  params: z.object({ userId: z.string().uuid().optional() }),
});

router.use(authMiddleware);

router.get("/usage", getUserUsageSummary);
router.get("/costs", validateRequest(userIdParamSchema), getUserCostBreakdown);
router.get("/costs/:userId", validateRequest(userIdParamSchema), roleCheck("ADMIN"), getUserCostBreakdown);
router.get("/tags", getTagAnalytics);

module.exports = router;
