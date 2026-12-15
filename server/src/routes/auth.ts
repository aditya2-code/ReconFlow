import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/User.js";
import { requireAuth, AuthRequest, AuthPayload } from "../middleware/auth.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const setAuthCookie = (res: Response, payload: AuthPayload) => {
  const secret = process.env.JWT_SECRET!;
  const token = jwt.sign(payload, secret, { expiresIn: "7d" });

  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const { name, email, password } = parsed.data;
  const existing = await User.findOne({ email });
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash, role: "ADMIN" });

  setAuthCookie(res, { userId: user.id, role: user.role, isGuest: false });
  res.status(201).json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, isGuest: false },
  });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid email or password format" });
    return;
  }

  const { email, password } = parsed.data;
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  setAuthCookie(res, { userId: user.id, role: user.role, isGuest: user.isGuest });
  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, isGuest: user.isGuest },
  });
});

// POST /api/auth/guest — 1-click recruiter demo login
router.post("/guest", async (_req, res) => {
  const guestEmail = "demo@reconflow.app";
  let guest = await User.findOne({ email: guestEmail });

  if (!guest) {
    const passwordHash = await bcrypt.hash("guest-demo-account", 10);
    guest = await User.create({
      name: "Finance Analyst (Demo)",
      email: guestEmail,
      passwordHash,
      role: "ADMIN",
      isGuest: true,
    });
  }

  setAuthCookie(res, { userId: guest.id, role: guest.role, isGuest: true });
  res.json({
    user: { id: guest.id, name: guest.name, email: guest.email, role: guest.role, isGuest: true },
  });
});

// POST /api/auth/logout
router.post("/logout", (_req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  });
  res.json({ message: "Logged out" });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const user = await User.findById(req.user?.userId).select("-passwordHash");
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }
  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, isGuest: user.isGuest },
  });
});

export default router;