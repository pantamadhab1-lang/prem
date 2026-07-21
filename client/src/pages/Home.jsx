import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listSlices } from "../api.js";

export default function Home() {
  const [slices, setSlices] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listSlices().then(setSlices).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-red-400">{error}</p>;
  if (!slices) return <p className="text-slate-400">Loading…</p>;

  if (slices.length === 0) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16 text-slate-400">
        <p className="mb-4">No songs yet.</p>
        <Link to="/new" className="text-indigo-400 hover:underline">
          Upload your first one →
        </Link>
      </div>
    );
  }

  return (
    <ul className="max-w-3xl mx-auto space-y-3">
      {slices.map((s) => (
        <li key={s.id}>
          <Link
            to={`/slice/${s.id}`}
            className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 hover:border-indigo-500 bg-slate-900/50 px-4 py-3 transition"
          >
            <div>
              <div className="font-medium">{s.title}</div>
              {s.artist && <div className="text-sm text-slate-400">{s.artist}</div>}
            </div>
            <span className="shrink-0 text-xs px-2 py-1 rounded-full border border-slate-700 text-slate-400">
              {s.type === "sheet" ? "Sheet music" : "Tab / lyrics"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
