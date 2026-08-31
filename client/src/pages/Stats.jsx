import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import StatsCharts from "../components/StatsCharts.jsx";
import { getStats } from "../api.js";
import NotFound from "./NotFound.jsx";

export default function Stats() {
  const { shortcode } = useParams();
  const [stats, setStats] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setStats(null);
    setMissing(false);

    getStats(shortcode).then((data) => {
      if (cancelled) return;
      if (!data) {
        setMissing(true);
      } else {
        setStats(data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shortcode]);

  if (missing) {
    return <NotFound />;
  }

  if (!stats) {
    return (
      <main className="mx-auto flex w-full max-w-5xl items-center justify-center px-6 py-24">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading stats…</p>
      </main>
    );
  }

  const { link } = stats;

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Analytics for
          </p>
          <h1 className="mt-1 truncate font-mono text-2xl font-bold sm:text-3xl">
            /{link.shortcode}
          </h1>
          <a
            href={link.longUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 block max-w-xl truncate text-sm text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {link.longUrl}
          </a>
        </div>
        <Link
          to="/"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          New link
        </Link>
      </div>

      {link.expired && (
        <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          This link has expired and no longer redirects. Historical stats are
          shown below.
        </div>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Total clicks" value={link.clickCount.toLocaleString()} />
        <SummaryCard label="Created" value={formatDate(link.createdAt)} />
        <SummaryCard
          label={link.expired ? "Expired" : "Expires"}
          value={formatDate(link.expiresAt)}
        />
      </section>

      <StatsCharts stats={stats} />
    </main>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}