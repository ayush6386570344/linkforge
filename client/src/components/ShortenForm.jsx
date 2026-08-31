import { useState } from "react";
import { Link } from "react-router-dom";

import { shorten } from "../api.js";
import ExpiryCountdown from "./ExpiryCountdown.jsx";

const inputClass =
  "mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700";

export default function ShortenForm() {
  const [longUrl, setLongUrl] = useState("");
  const [expiryHours, setExpiryHours] = useState("24");
  const [customKeyword, setCustomKeyword] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { ok, data } = await shorten({
        longUrl,
        ...(expiryHours !== "" && { expiryHours: Number(expiryHours) }),
        ...(customKeyword.trim() !== "" && { customKeyword: customKeyword.trim() }),
      });
      if (!ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }
      setResult(data);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setResult(null);
    setLongUrl("");
    setCustomKeyword("");
    setExpiryHours("24");
    setError(null);
  }

  if (result) {
    return <ResultCard result={result} onReset={reset} />;
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <label htmlFor="longUrl" className="block text-sm font-medium">
        Long URL
      </label>
      <input
        id="longUrl"
        type="url"
        required
        value={longUrl}
        onChange={(e) => setLongUrl(e.target.value)}
        placeholder="https://example.com/a/very/long/url"
        className={inputClass}
      />

      {showOptions && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="expiryHours" className="block text-sm font-medium">
              Expires after (hours)
            </label>
            <input
              id="expiryHours"
              type="number"
              min={1}
              max={8760}
              value={expiryHours}
              onChange={(e) => setExpiryHours(e.target.value)}
              placeholder="24"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="customKeyword" className="block text-sm font-medium">
              Custom keyword <span className="font-normal text-zinc-500">(optional)</span>
            </label>
            <input
              id="customKeyword"
              type="text"
              value={customKeyword}
              onChange={(e) => setCustomKeyword(e.target.value)}
              placeholder="my-launch"
              pattern="[a-zA-Z0-9-]{3,20}"
              title="3-20 characters: letters, numbers, hyphens"
              className={inputClass}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowOptions((v) => !v)}
          className="text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
        >
          {showOptions ? "Hide options" : "More options"}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {submitting ? "Forging…" : "Shorten"}
        </button>
      </div>
    </form>
  );
}

function ResultCard({ result, onReset }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (e.g. insecure context); the URL is selectable.
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <img
          src={result.qrCodeDataUrl}
          alt="QR code for the short link"
          width={128}
          height={128}
          className="shrink-0 rounded-lg border border-zinc-200 dark:border-zinc-800"
        />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Your short link
          </p>
          <a
            href={result.shortUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block truncate font-mono text-lg font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {result.shortUrl}
          </a>

          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            Expires in <ExpiryCountdown expiresAt={result.expiresAt} />
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <button
              type="button"
              onClick={copy}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
            <Link
              to={statsPath(result.statsUrl)}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              View stats
            </Link>
            <button
              type="button"
              onClick={onReset}
              className="px-2 py-2 text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
            >
              Shorten another
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function statsPath(statsUrl) {
  try {
    return new URL(statsUrl).pathname;
  } catch {
    return "/";
  }
}