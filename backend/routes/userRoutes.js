import express from "express";

const router = express.Router();

// activeUsers is passed in from socketHandler's in-memory store
// We expose a simple check endpoint
router.get("/check/:username", (req, res) => {
  const { activeUsers } = req.app.locals;
  const taken = [...activeUsers.values()].some(
    (u) => u.username === req.params.username
  );
  res.json({ taken });
});

router.get("/", (req, res) => {
  const { activeUsers } = req.app.locals;
  const users = [...activeUsers.values()].map((u) => u.username);
  res.json(users);
});

export default router;
