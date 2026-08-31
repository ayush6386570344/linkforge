import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { getStats } from "../api.js";
import NotFound from "./NotFound.jsx";

export default function Expired() {
  const { shortcode } = useParams();
  const [expiresAt, setExpiresAt] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setExpiresAt(null);
    setMissing(false);

    getStats(shortcode).then((data) => {
      if (cancelled) return;
      if (!data) {
        setMissing(true);
      } else {
        setExpiresAt(data.link.expiresAt);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shortcode]);

  if (missing) {
    return <NotFound />;
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-6 text-center">
      <p className="text-5xl">⏰</p>
      <h1 className="mt-4 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
        This link has expired
      </h1>
      <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        <span className="font-mono text-zinc-800 dark:text-zinc-200">/{shortcode}</span>{" "}
        was a temporary link that stopped working on{" "}
        {expiresAt ? formatDate(expiresAt) : "…"}. Its historical stats are still
        available.
      </p>
      <div className="mt-8 flex gap-3">
        <Link
          to={`/stats/${shortcode}`}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          View stats
        </Link>
        <Link
          to="/"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Create a new link
        </Link>
      </div>
    </main>
  );
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}