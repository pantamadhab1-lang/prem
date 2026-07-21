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
  createTabSlice,
  createSheetSlice,
  updateLineTimestamps,
  deleteSlice,
} from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const CLIENT_DIST = path.join(__dirname, "../client/dist");
const CLIENT_INDEX = path.join(CLIENT_DIST, "index.html");

const ALLOWED_AUDIO_EXT = new Set([".mp3", ".wav", ".ogg", ".m4a", ".flac"]);
const ALLOWED_MUSICXML_EXT = new Set([".xml", ".musicxml", ".mxl"]);
const ALLOWED_EXT_BY_FIELD = { audio: ALLOWED_AUDIO_EXT, musicxml: ALLOWED_MUSICXML_EXT };

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ALLOWED_EXT_BY_FIELD[file.fieldname];
    const safeExt = allowed?.has(ext) ? ext : "";
    cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ALLOWED_EXT_BY_FIELD[file.fieldname];
    if (!allowed?.has(ext)) {
      return cb(new Error(`Unsupported file type for ${file.fieldname}`));
    }
    cb(null, true);
  },
}).fields([
  { name: "audio", maxCount: 1 },
  { name: "musicxml", maxCount: 1 },
]);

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

function cleanupUploadedFiles(files) {
  for (const file of Object.values(files || {}).flat()) {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
  }
}

app.post("/api/slices", upload, (req, res) => {
  const { title, artist, type } = req.body;
  const files = req.files || {};

  if (!title || !title.trim()) {
    cleanupUploadedFiles(files);
    return res.status(400).json({ error: "Title is required" });
  }

  if (type === "sheet") {
    const musicxmlFile = files.musicxml?.[0];
    if (!musicxmlFile) {
      cleanupUploadedFiles(files);
      return res.status(400).json({ error: "MusicXML file is required" });
    }
    const slice = createSheetSlice({
      title: title.trim(),
      artist: (artist || "").trim(),
      musicxmlFilename: musicxmlFile.filename,
    });
    return res.status(201).json(slice);
  }

  const audioFile = files.audio?.[0];
  if (!audioFile) {
    cleanupUploadedFiles(files);
    return res.status(400).json({ error: "Audio file is required" });
  }

  let lines;
  try {
    lines = JSON.parse(req.body.lines || "[]");
  } catch {
    cleanupUploadedFiles(files);
    return res.status(400).json({ error: "Invalid lines payload" });
  }
  if (!Array.isArray(lines) || lines.length === 0) {
    cleanupUploadedFiles(files);
    return res.status(400).json({ error: "At least one tab/lyric line is required" });
  }

  const slice = createTabSlice({
    title: title.trim(),
    artist: (artist || "").trim(),
    audioFilename: audioFile.filename,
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
  for (const filename of [slice?.audioFilename, slice?.musicxmlFilename]) {
    if (!filename) continue;
    const filePath = path.join(UPLOAD_DIR, filename);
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
