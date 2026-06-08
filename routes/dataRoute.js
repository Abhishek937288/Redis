import { Router } from "express";
import { getData } from "../controllers/dataController.js";
import { rateLimit } from "../middleware/rateLimiterMiddleware.js";

const router = Router();

// to get the redis data if not then add from another api with redis rate limiting


router.get("/",rateLimit, getData);

export default router;
