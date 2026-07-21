import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import {
  listSlices,
  getSlice,
  createSlice,
  updateLineTimestamps,
  deleteSlice,
} from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const CLIENT_DIST = path.join(__dirname, "../client/dist");
const CLIENT_INDEX = path.join(CLIENT_DIST, "index.html");

const ALLOWED_AUDIO_EXT = new Set([".mp3", ".wav", ".ogg", ".m4a", ".flac"]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_AUDIO_EXT.has(ext) ? ext : "";
    cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_AUDIO_EXT.has(ext)) {
      return cb(new Error("Unsupported audio file type"));
    }
    cb(null, true);
  },
});

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(UPLOAD_DIR));
if (fs.existsSync(CLIENT_DIST)) app.use(express.static(CLIENT_DIST));

app.get("/api/slices", (_req, res) => {
  res.json(listSlices());
});

app.get("/api/slices/:id", (req, res) => {
  const slice = getSlice(req.params.id);
  if (!slice) return res.status(404).json({ error: "Not found" });
  res.json(slice);
});

app.post("/api/slices", upload.single("audio"), (req, res) => {
  const { title, artist } = req.body;
  if (!req.file) return res.status(400).json({ error: "Audio file is required" });
  if (!title || !title.trim()) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "Title is required" });
  }

  let lines;
  try {
    lines = JSON.parse(req.body.lines || "[]");
  } catch {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "Invalid lines payload" });
  }
  if (!Array.isArray(lines) || lines.length === 0) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "At least one tab/lyric line is required" });
  }

  const slice = createSlice({
    title: title.trim(),
    artist: (artist || "").trim(),
    audioFilename: req.file.filename,
    lines,
  });
  res.status(201).json(slice);
});

app.patch("/api/slices/:id/lines", (req, res) => {
  const { lines } = req.body;
  if (!Array.isArray(lines)) {
    return res.status(400).json({ error: "lines must be an array of { id, timestamp }" });
  }
  const slice = updateLineTimestamps(req.params.id, lines);
  if (!slice) return res.status(404).json({ error: "Not found" });
  res.json(slice);
});

app.delete("/api/slices/:id", (req, res) => {
  const slice = getSlice(req.params.id);
  if (slice?.audioFilename) {
    const filePath = path.join(UPLOAD_DIR, slice.audioFilename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  const ok = deleteSlice(req.params.id);
  if (!ok) return res.status(404).json({ error: "Not found" });
  res.status(204).end();
});

// Any non-API route falls through to the client's index.html so
// client-side routing (e.g. /slice/:id) works on a hard refresh.
app.get(/^(?!\/api|\/uploads).*/, (_req, res, next) => {
  if (!fs.existsSync(CLIENT_INDEX)) return next();
  res.sendFile(CLIENT_INDEX);
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Unexpected error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`TabSync API listening on http://localhost:${PORT}`));
