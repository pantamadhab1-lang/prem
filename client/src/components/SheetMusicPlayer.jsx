import { useEffect, useRef, useState } from "react";
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";

// Waits `ms` milliseconds, but resolves early if cancelRef flips true —
// lets Pause/Stop interrupt a scheduled note gap almost immediately.
function cancellableSleep(ms, cancelRef) {
  return new Promise((resolve) => {
    const start = performance.now();
    function check() {
      if (cancelRef.current || performance.now() - start >= ms) return resolve();
      requestAnimationFrame(check);
    }
    check();
  });
}

function playNotes(ctx, notes, bpm, speed) {
  const now = ctx.currentTime;
  for (const note of notes) {
    const pitch = note.TransposedPitch || note.Pitch;
    if (!pitch) continue;
    const freq = pitch.Frequency;
    const durWholeNotes = note.Length.RealValue;
    const durSeconds = Math.max(0.05, (durWholeNotes * 4 * 60) / bpm / speed);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durSeconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durSeconds + 0.02);
  }
}

export default function SheetMusicPlayer({ slice }) {
  const containerRef = useRef(null);
  const osmdRef = useRef(null);
  const audioCtxRef = useRef(null);
  const cancelRef = useRef(false);
  const stepRef = useRef(0);
  const speedRef = useRef(1);
  const loopRef = useRef({ start: null, end: null });

  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState({ start: null, end: null });

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError("");

    async function init() {
      const res = await fetch(`/uploads/${slice.musicxmlFilename}`);
      if (!res.ok) throw new Error("Could not load the MusicXML file");
      const blob = await res.blob();

      const osmd = new OpenSheetMusicDisplay(containerRef.current, {
        autoResize: true,
        followCursor: true,
      });
      await osmd.load(blob);
      if (cancelled) return;
      osmd.render();
      osmd.cursor.show();
      osmdRef.current = osmd;
      stepRef.current = 0;
      setStatus("ready");
    }

    init().catch((err) => {
      if (cancelled) return;
      console.error(err);
      setError(err.message || "Could not render this MusicXML file");
      setStatus("error");
    });

    return () => {
      cancelled = true;
      cancelRef.current = true;
      if (containerRef.current) containerRef.current.innerHTML = "";
      osmdRef.current = null;
    };
  }, [slice.id, slice.musicxmlFilename]);

  function getAudioContext() {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtxRef.current;
  }

  async function seekToStep(targetStep) {
    const osmd = osmdRef.current;
    if (!osmd) return;
    osmd.cursor.reset();
    let i = 0;
    while (i < targetStep && !osmd.cursor.Iterator.EndReached) {
      osmd.cursor.next();
      i++;
    }
    stepRef.current = i;
  }

  async function play() {
    const osmd = osmdRef.current;
    if (!osmd || playing) return;
    const ctx = getAudioContext();
    await ctx.resume();

    if (osmd.cursor.Iterator.EndReached) {
      await seekToStep(0);
    }

    cancelRef.current = false;
    setPlaying(true);

    while (!cancelRef.current && !osmd.cursor.Iterator.EndReached) {
      const notes = osmd.cursor.NotesUnderCursor().filter((n) => !n.isRest());
      const bpm = osmd.cursor.Iterator.CurrentBpm || 120;
      const startTs = osmd.cursor.Iterator.currentTimeStamp.RealValue;

      playNotes(ctx, notes, bpm, speedRef.current);

      osmd.cursor.next();
      stepRef.current += 1;

      const endTs = osmd.cursor.Iterator.EndReached
        ? startTs
        : osmd.cursor.Iterator.currentTimeStamp.RealValue;
      let deltaWholeNotes = endTs - startTs;
      if (!(deltaWholeNotes > 0)) deltaWholeNotes = 0.25;
      const seconds = (deltaWholeNotes * 4 * 60) / bpm / speedRef.current;

      await cancellableSleep(seconds * 1000, cancelRef);

      const { start, end } = loopRef.current;
      if (!cancelRef.current && end != null && stepRef.current >= end) {
        await seekToStep(start ?? 0);
      }
    }

    if (osmd.cursor.Iterator.EndReached) {
      await seekToStep(0);
    }
    setPlaying(false);
  }

  function pause() {
    cancelRef.current = true;
    setPlaying(false);
  }

  async function rewind() {
    cancelRef.current = true;
    setPlaying(false);
    await seekToStep(0);
  }

  function setLoopBound(bound) {
    setLoop((prev) => ({ ...prev, [bound]: stepRef.current }));
  }

  return (
    <div>
      {status === "loading" && <p className="text-slate-400">Rendering sheet music…</p>}
      {status === "error" && <p className="text-red-400">{error}</p>}

      <div
        className={`flex items-center gap-3 flex-wrap mb-4 rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-3 ${
          status !== "ready" ? "opacity-50 pointer-events-none" : ""
        }`}
      >
        <button
          onClick={playing ? pause : play}
          className="bg-indigo-600 hover:bg-indigo-500 w-10 h-10 rounded-full flex items-center justify-center"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? "⏸" : "▶"}
        </button>

        <button
          onClick={rewind}
          className="px-2 py-1 rounded border border-slate-700 hover:border-indigo-500 text-sm"
        >
          ⟲ Rewind
        </button>

        <label className="flex items-center gap-2 text-sm text-slate-300">
          Speed
          <input
            type="range"
            min="0.4"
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
      </div>

      <p className="text-xs text-slate-500 mb-2">
        Notes are synthesized from the score itself (no separate recording needed), so slowing
        down never changes pitch.
      </p>

      <div className="bg-white rounded-lg p-4 overflow-x-auto" ref={containerRef} />
    </div>
  );
}
