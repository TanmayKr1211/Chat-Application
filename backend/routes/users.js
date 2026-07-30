import express from "express";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

// List / search users (excluding self) to start new conversations
router.get("/", async (req, res) => {
  const { search = "" } = req.query;
  const filter = {
    _id: { $ne: req.userId },
    ...(search ? { username: { $regex: search, $options: "i" } } : {}),
  };
  const users = await User.find(filter).limit(50);
  res.json({ users: users.map((u) => u.toSafeJSON()) });
});

export default router;
