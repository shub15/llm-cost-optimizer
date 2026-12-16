import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex max-w-3xl flex-col items-start px-4 py-20 sm:px-6 sm:py-28">
      <p className="eyebrow">404 · Not found</p>
      <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
        This report link doesn&apos;t exist.
      </h1>
      <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-soft">
        Share links are random 12-character ids. If you copied it from a chat,
        check that the whole link made it across — or just run the estimate
        yourself. It takes about a minute and needs no login.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/#estimator" className="btn btn-primary">
          Estimate my spend
        </Link>
        <Link href="/methodology" className="btn btn-ghost">
          Read the methodology
        </Link>
      </div>
    </main>
  );
}
