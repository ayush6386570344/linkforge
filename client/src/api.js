export async function shorten(payload) {
  const res = await fetch("/api/shorten", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function getStats(shortcode) {
  const res = await fetch(`/api/stats/${encodeURIComponent(shortcode)}`);
  if (!res.ok) return null;
  return res.json();
}