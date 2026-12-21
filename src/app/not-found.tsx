import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex max-w-3xl flex-col items-start px-4 py-20 sm:px-6 sm:py-28">
      <p className="text-sm font-medium text-ink-soft">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
        Report not found.
      </h1>
      <p className="mt-3 max-w-md text-ink-soft">
        This link doesn&apos;t exist. You can run your own estimate instead.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/#estimator" className="btn btn-primary">
          Estimate my spend
        </Link>
        <Link href="/methodology" className="btn btn-ghost">
          Methodology
        </Link>
      </div>
    </main>
  );
}
