import { Routes, Route, Link } from "react-router-dom";
import Home from "./pages/Home.jsx";
import CreateSlice from "./pages/CreateSlice.jsx";
import ViewSlice from "./pages/ViewSlice.jsx";

export default function App() {
  return (
    <div className="min-h-full flex flex-col">
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <Link to="/" className="text-lg font-semibold tracking-tight">
          🎸 TabSync
        </Link>
        <Link
          to="/new"
          className="text-sm bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-md transition"
        >
          + New song
        </Link>
      </header>
      <main className="flex-1 px-6 py-8 max-w-3xl mx-auto w-full">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new" element={<CreateSlice />} />
          <Route path="/slice/:id" element={<ViewSlice />} />
        </Routes>
      </main>
    </div>
  );
}
