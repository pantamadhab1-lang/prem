import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createTabSlice, createSheetSlice } from "../api.js";

export default function CreateSlice() {
  const navigate = useNavigate();
  const [type, setType] = useState("tab"); // "tab" | "sheet"
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [tabText, setTabText] = useState("");
  const [musicxmlFile, setMusicxmlFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      let slice;
      if (type === "sheet") {
        if (!musicxmlFile) throw new Error("Choose a MusicXML file (.xml, .musicxml or .mxl).");
        slice = await createSheetSlice({ title, artist, musicxmlFile });
      } else {
        const lines = tabText
          .split("\n")
          .map((l) => l.trimEnd())
          .filter((l) => l.length > 0);
        if (!audioFile) throw new Error("Choose an audio file.");
        if (lines.length === 0) throw new Error("Paste at least one line of tab or lyrics.");
        slice = await createTabSlice({ title, artist, audioFile, lines });
      }
      navigate(`/slice/${slice.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-5">
      <h1 className="text-xl font-semibold">Upload a song</h1>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setType("tab")}
          className={`px-3 py-1.5 rounded-md text-sm border ${
            type === "tab"
              ? "bg-indigo-600 border-indigo-600"
              : "border-slate-700 hover:border-indigo-500"
          }`}
        >
          Tab / lyrics + audio
        </button>
        <button
          type="button"
          onClick={() => setType("sheet")}
          className={`px-3 py-1.5 rounded-md text-sm border ${
            type === "sheet"
              ? "bg-indigo-600 border-indigo-600"
              : "border-slate-700 hover:border-indigo-500"
          }`}
        >
          Sheet music (MusicXML)
        </button>
      </div>

      <div>
        <label className="block text-sm mb-1 text-slate-300">Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2"
        />
      </div>

      <div>
        <label className="block text-sm mb-1 text-slate-300">Artist (optional)</label>
        <input
          value={artist}
          onChange={(e) => setArtist(e.target.value)}
          className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2"
        />
      </div>

      {type === "sheet" ? (
        <div>
          <label className="block text-sm mb-1 text-slate-300">
            MusicXML file — exported from MuseScore, Finale, Sibelius, etc. (.xml, .musicxml, or
            compressed .mxl)
          </label>
          <input
            type="file"
            accept=".xml,.musicxml,.mxl"
            onChange={(e) => setMusicxmlFile(e.target.files?.[0] ?? null)}
            required
            className="w-full text-sm"
          />
          <p className="text-xs text-slate-500 mt-1">
            Playback is synthesized directly from the notation — no audio recording needed.
          </p>
        </div>
      ) : (
        <>
          <div>
            <label className="block text-sm mb-1 text-slate-300">Audio file</label>
            <input
              type="file"
              accept=".mp3,.wav,.ogg,.m4a,.flac,audio/*"
              onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
              required
              className="w-full text-sm"
            />
          </div>

          <div>
            <label className="block text-sm mb-1 text-slate-300">
              Tab / lyrics — one line per row. You'll sync timestamps to each line next.
            </label>
            <textarea
              value={tabText}
              onChange={(e) => setTabText(e.target.value)}
              rows={10}
              placeholder={"e|--0--0--3--|\nB|--1--1--0--|\n...\nor just lyric lines"}
              className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 font-mono text-sm"
            />
          </div>
        </>
      )}

      {error && <p className="text-red-400 text-sm">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 rounded-md transition"
      >
        {submitting ? "Uploading…" : type === "sheet" ? "Create" : "Create & sync"}
      </button>
    </form>
  );
}
