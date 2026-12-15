import { Router } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { Types } from "mongoose";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { ReconciliationJob, Discrepancy } from "../models/Reconciliation.js";
import { runReconciliation } from "../services/reconcile.js";
import { generateSampleCSVs } from "../scripts/generateCsv.js";

const router = Router();

const uploadDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({ dest: uploadDir, limits: { fileSize: 25 * 1024 * 1024 } });

// POST /api/jobs/upload — Upload two CSVs and run reconciliation
router.post(
  "/upload",
  requireAuth,
  upload.fields([
    { name: "internalCsv", maxCount: 1 },
    { name: "gatewayCsv", maxCount: 1 },
  ]),
  async (req: AuthRequest, res) => {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const internalFile = files?.internalCsv?.[0];
    const gatewayFile = files?.gatewayCsv?.[0];

    if (!internalFile || !gatewayFile) {
      res.status(400).json({ error: "Both internalCsv and gatewayCsv files are required" });
      return;
    }

    const jobName = (req.body.name as string)?.trim() || `Batch ${new Date().toLocaleDateString()}`;
    const job = await ReconciliationJob.create({
      name: jobName,
      createdBy: req.user!.userId,
    });

    try {
      await runReconciliation(job._id as Types.ObjectId, internalFile.path, gatewayFile.path, true);
      const completedJob = await ReconciliationJob.findById(job._id);
      res.status(201).json({ job: completedJob });
    } catch (err) {
      console.error("Reconciliation error:", err);
      res.status(500).json({ error: "Failed to process CSV files" });
    }
  }
);

// POST /api/jobs/sample — 1-click 10k-row sample batch for recruiters
router.post("/sample", requireAuth, async (req: AuthRequest, res) => {
  const { internalPath, gatewayPath } = generateSampleCSVs(10000);
  const timeLabel = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  const job = await ReconciliationJob.create({
    name: `Razorpay 10k Sample (${timeLabel})`,
    createdBy: req.user!.userId,
  });

  try {
    await runReconciliation(job._id as Types.ObjectId, internalPath, gatewayPath, false);
    const completedJob = await ReconciliationJob.findById(job._id);
    res.status(201).json({ job: completedJob });
  } catch (err) {
    console.error("Sample reconciliation error:", err);
    res.status(500).json({ error: "Failed to run sample batch" });
  }
});

// GET /api/jobs — List all jobs for current user
router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const jobs = await ReconciliationJob.find({ createdBy: req.user!.userId })
    .sort({ createdAt: -1 })
    .limit(20);
  res.json({ jobs });
});

// GET /api/jobs/:id/summary — Breakdown by discrepancy type
router.get("/:id/summary", requireAuth, async (req: AuthRequest, res) => {
  const job = await ReconciliationJob.findOne({ _id: req.params.id, createdBy: req.user!.userId });
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const breakdown = await Discrepancy.aggregate([
    { $match: { jobId: job._id } },
    {
      $group: {
        _id: "$type",
        count: { $sum: 1 },
        totalImpactPaise: { $sum: { $abs: "$differencePaise" } },
      },
    },
    { $sort: { totalImpactPaise: -1 } },
  ]);

  res.json({ job, breakdown });
});

// GET /api/jobs/:id/discrepancies — Paginated & filterable list
router.get("/:id/discrepancies", requireAuth, async (req: AuthRequest, res) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 25);
  const type = req.query.type as string | undefined;
  const status = req.query.status as string | undefined;
  const search = (req.query.search as string)?.trim();

  const filter: Record<string, unknown> = { jobId: req.params.id };
  if (type && type !== "ALL") filter.type = type;
  if (status && status !== "ALL") filter.resolutionStatus = status;
  if (search) filter.orderId = { $regex: search, $options: "i" };

  const [items, total] = await Promise.all([
    Discrepancy.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Discrepancy.countDocuments(filter),
  ]);

  res.json({
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// PATCH /api/jobs/discrepancies/:id — Resolve a discrepancy with an audit note
router.patch("/discrepancies/:id", requireAuth, async (req: AuthRequest, res) => {
  const { resolutionStatus, resolutionNote } = req.body;
  const allowed = ["OPEN", "INVESTIGATING", "RESOLVED", "IGNORED"];

  if (!allowed.includes(resolutionStatus)) {
    res.status(400).json({ error: "Invalid resolution status" });
    return;
  }

  const updated = await Discrepancy.findByIdAndUpdate(
    req.params.id,
    {
      resolutionStatus,
      resolutionNote: resolutionNote ?? "",
      resolvedAt: resolutionStatus === "RESOLVED" ? new Date() : undefined,
    },
    { new: true }
  );

  if (!updated) {
    res.status(404).json({ error: "Discrepancy not found" });
    return;
  }

  res.json({ discrepancy: updated });
});

// GET /api/jobs/:id/export — Download unresolved discrepancies as CSV
router.get("/:id/export", requireAuth, async (req: AuthRequest, res) => {
  const rows = await Discrepancy.find({
    jobId: req.params.id,
    resolutionStatus: { $ne: "RESOLVED" },
  }).lean();

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="discrepancies-${req.params.id}.csv"`);

  res.write("order_id,type,expected_inr,actual_inr,difference_inr,status,note\n");
  for (const r of rows) {
    const line = [
      r.orderId,
      r.type,
      (r.expectedPaise / 100).toFixed(2),
      (r.actualPaise / 100).toFixed(2),
      (r.differencePaise / 100).toFixed(2),
      r.resolutionStatus,
      `"${(r.resolutionNote || "").replace(/"/g, '""')}"`,
    ].join(",");
    res.write(line + "\n");
  }
  res.end();
});

export default router;