import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getSlice } from "../api.js";
import Player from "../components/Player.jsx";
import SheetMusicPlayer from "../components/SheetMusicPlayer.jsx";

export default function ViewSlice() {
  const { id } = useParams();
  const [slice, setSlice] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getSlice(id).then(setSlice).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="text-red-400">{error}</p>;
  if (!slice) return <p className="text-slate-400">Loading…</p>;

  const wide = slice.type === "sheet";

  return (
    <div className={wide ? "max-w-5xl mx-auto" : "max-w-3xl mx-auto"}>
      <Link to="/" className="text-sm text-slate-400 hover:text-slate-200">
        ← All songs
      </Link>
      <h1 className="text-2xl font-semibold mt-2">{slice.title}</h1>
      {slice.artist && <p className="text-slate-400 mb-4">{slice.artist}</p>}
      {slice.type === "sheet" ? (
        <SheetMusicPlayer slice={slice} />
      ) : (
        <Player slice={slice} onSliceUpdate={setSlice} />
      )}
    </div>
  );
}
