import { Link, Route, Routes } from "react-router-dom";

import Expired from "./pages/Expired.jsx";
import Home from "./pages/Home.jsx";
import NotFound from "./pages/NotFound.jsx";
import Stats from "./pages/Stats.jsx";

export default function App() {
  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50 font-sans text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="font-mono text-lg font-bold tracking-tight">
            link<span className="text-indigo-600 dark:text-indigo-400">forge</span>
          </Link>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            no login · links expire · public stats
          </span>
        </div>
      </header>

      <div className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/stats/:shortcode" element={<Stats />} />
          <Route path="/expired/:shortcode" element={<Expired />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>

      <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        Built with Node.js · React · Redis · Postgres · BullMQ
      </footer>
    </div>
  );
}