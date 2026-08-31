import ShortenForm from "../components/ShortenForm.jsx";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16">
      <section className="text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Short links that{" "}
          <span className="text-indigo-600 dark:text-indigo-400">
            clean up after themselves
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Paste a URL, optionally pick an expiry and a custom keyword, and get a
          short link with public analytics. No account needed.
        </p>
      </section>
      <section className="mt-10">
        <ShortenForm />
      </section>
    </main>
  );
}