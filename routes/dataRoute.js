import { Router } from "express";
import { getData } from "../controllers/dataController.js";

const router = Router();

// to get the redis data if not then add from another api

router.get("/", getData);

export default router;
