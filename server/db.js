import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ slices: [] }, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
}

function writeDb(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

export function listSlices() {
  return readDb().slices.map(
    ({ id, type, title, artist, audioFilename, musicxmlFilename, createdAt }) => ({
      id,
      type,
      title,
      artist,
      audioFilename,
      musicxmlFilename,
      createdAt,
    })
  );
}

export function getSlice(id) {
  return readDb().slices.find((s) => s.id === id) || null;
}

export function createTabSlice({ title, artist, audioFilename, lines }) {
  const db = readDb();
  const slice = {
    id: crypto.randomUUID(),
    type: "tab",
    title,
    artist,
    audioFilename,
    createdAt: new Date().toISOString(),
    lines: lines.map((text, position) => ({
      id: crypto.randomUUID(),
      position,
      text,
      timestamp: null,
    })),
  };
  db.slices.push(slice);
  writeDb(db);
  return slice;
}

export function createSheetSlice({ title, artist, musicxmlFilename }) {
  const db = readDb();
  const slice = {
    id: crypto.randomUUID(),
    type: "sheet",
    title,
    artist,
    musicxmlFilename,
    createdAt: new Date().toISOString(),
  };
  db.slices.push(slice);
  writeDb(db);
  return slice;
}

export function updateLineTimestamps(sliceId, lineUpdates) {
  const db = readDb();
  const slice = db.slices.find((s) => s.id === sliceId);
  if (!slice) return null;

  const updatesById = new Map(lineUpdates.map((u) => [u.id, u.timestamp]));
  slice.lines = slice.lines.map((line) =>
    updatesById.has(line.id) ? { ...line, timestamp: updatesById.get(line.id) } : line
  );

  writeDb(db);
  return slice;
}

export function deleteSlice(id) {
  const db = readDb();
  const before = db.slices.length;
  db.slices = db.slices.filter((s) => s.id !== id);
  writeDb(db);
  return db.slices.length < before;
}
