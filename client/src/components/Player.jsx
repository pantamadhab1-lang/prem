import { useEffect, useRef, useState, useCallback } from "react";
import { updateLineTimestamps } from "../api.js";

const hasAnyTimestamp = (lines) => lines.some((l) => l.timestamp != null);

function formatTime(t) {
  if (t == null || Number.isNaN(t)) return "--:--";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function Player({ slice, onSliceUpdate }) {
  const audioRef = useRef(null);
  const rafRef = useRef(null);

  const [lines, setLines] = useState(slice.lines);
  const [mode, setMode] = useState(hasAnyTimestamp(slice.lines) ? "play" : "sync");
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [syncCursor, setSyncCursor] = useState(0);
  const [loop, setLoop] = useState({ start: null, end: null });
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => setLines(slice.lines), [slice.lines]);

  // Drive currentTime + loop-back from the audio element every frame while playing.
  useEffect(() => {
    function tick() {
      const audio = audioRef.current;
      if (audio) {
        setCurrentTime(audio.currentTime);
        if (loop.end != null && audio.currentTime >= loop.end) {
          audio.currentTime = loop.start ?? 0;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [loop]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  const activeLineIndex = (() => {
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].timestamp != null && lines[i].timestamp <= currentTime) idx = i;
    }
    return idx;
  })();

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play();
      setPlaying(true);
    } else {
      audio.pause();
      setPlaying(false);
    }
  }, []);

  const tapSync = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || syncCursor >= lines.length) return;
    setLines((prev) =>
      prev.map((l, i) => (i === syncCursor ? { ...l, timestamp: audio.currentTime } : l))
    );
    setSyncCursor((c) => Math.min(c + 1, lines.length));
  }, [syncCursor, lines.length]);

  // Spacebar taps the current line while in sync mode.
  useEffect(() => {
    if (mode !== "sync") return;
    function onKey(e) {
      if (e.code === "Space" && e.target.tagName !== "INPUT" && e.target.tagName !== "TEXTAREA") {
        e.preventDefault();
        tapSync();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, tapSync]);

  async function saveSync() {
    setSaving(true);
    setSaveMsg("");
    try {
      const updated = await updateLineTimestamps(
        slice.id,
        lines.map((l) => ({ id: l.id, timestamp: l.timestamp }))
      );
      onSliceUpdate(updated);
      setMode("play");
      setSaveMsg("Saved!");
    } catch (err) {
      setSaveMsg(err.message);
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(""), 3000);
    }
  }

  function seekTo(timestamp) {
    if (timestamp == null || !audioRef.current) return;
    audioRef.current.currentTime = timestamp;
    setCurrentTime(timestamp);
  }

  function setLoopBound(bound) {
    const t = lines[activeLineIndex >= 0 ? activeLineIndex : 0]?.timestamp ?? currentTime;
    setLoop((prev) => ({ ...prev, [bound]: t }));
  }

  return (
    <div>
      <audio
        ref={audioRef}
        src={`/uploads/${slice.audioFilename}`}
        onEnded={() => setPlaying(false)}
      />

      <div className="flex items-center gap-3 flex-wrap mb-4 rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-3">
        <button
          onClick={togglePlay}
          className="bg-indigo-600 hover:bg-indigo-500 w-10 h-10 rounded-full flex items-center justify-center"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? "⏸" : "▶"}
        </button>

        <span className="text-sm text-slate-400 tabular-nums w-12">{formatTime(currentTime)}</span>

        <label className="flex items-center gap-2 text-sm text-slate-300">
          Speed
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.05"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          />
          <span className="tabular-nums w-10">{speed.toFixed(2)}x</span>
        </label>

        <div className="flex items-center gap-1 text-sm">
          <button
            onClick={() => setLoopBound("start")}
            className="px-2 py-1 rounded border border-slate-700 hover:border-indigo-500"
          >
            Set A
          </button>
          <button
            onClick={() => setLoopBound("end")}
            className="px-2 py-1 rounded border border-slate-700 hover:border-indigo-500"
          >
            Set B
          </button>
          {(loop.start != null || loop.end != null) && (
            <button
              onClick={() => setLoop({ start: null, end: null })}
              className="px-2 py-1 rounded border border-slate-700 hover:border-red-500 text-slate-400"
            >
              Clear loop
            </button>
          )}
        </div>

        <button
          onClick={() => {
            setMode(mode === "sync" ? "play" : "sync");
            setSyncCursor(0);
          }}
          className="ml-auto px-3 py-1.5 rounded-md border border-slate-700 hover:border-indigo-500 text-sm"
        >
          {mode === "sync" ? "Exit sync mode" : "Edit sync"}
        </button>
      </div>

      {mode === "sync" && (
        <div className="mb-4 rounded-lg border border-indigo-800 bg-indigo-950/40 px-4 py-3 text-sm">
          <p className="mb-2">
            Play the song and press <kbd className="px-1 bg-slate-800 rounded">Space</kbd> (or
            tap the button) right when each highlighted line starts.
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={tapSync}
              disabled={syncCursor >= lines.length}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-3 py-1.5 rounded-md"
            >
              Tap line {Math.min(syncCursor + 1, lines.length)}/{lines.length}
            </button>
            <button
              onClick={saveSync}
              disabled={saving}
              className="px-3 py-1.5 rounded-md border border-slate-700 hover:border-indigo-500 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save timestamps"}
            </button>
            {saveMsg && <span className="text-slate-400">{saveMsg}</span>}
          </div>
        </div>
      )}

      <ol className="space-y-1 font-mono text-sm">
        {lines.map((line, i) => {
          const isActive = mode === "play" && i === activeLineIndex;
          const isSyncCursor = mode === "sync" && i === syncCursor;
          return (
            <li
              key={line.id}
              onClick={() => mode === "play" && seekTo(line.timestamp)}
              className={`px-3 py-1.5 rounded-md whitespace-pre transition cursor-pointer ${
                isActive
                  ? "bg-indigo-600/30 border border-indigo-500"
                  : isSyncCursor
                  ? "bg-amber-500/20 border border-amber-500"
                  : "border border-transparent hover:border-slate-700"
              }`}
            >
              <span className="text-slate-500 mr-3 select-none">
                {line.timestamp != null ? formatTime(line.timestamp) : "--:--"}
              </span>
              {line.text}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
