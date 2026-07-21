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
      <div className="text-center py-16 text-slate-400">
        <p className="mb-4">No songs yet.</p>
        <Link to="/new" className="text-indigo-400 hover:underline">
          Upload your first one →
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {slices.map((s) => (
        <li key={s.id}>
          <Link
            to={`/slice/${s.id}`}
            className="block rounded-lg border border-slate-800 hover:border-indigo-500 bg-slate-900/50 px-4 py-3 transition"
          >
            <div className="font-medium">{s.title}</div>
            {s.artist && <div className="text-sm text-slate-400">{s.artist}</div>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
