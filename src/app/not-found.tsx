import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      className="mx-auto flex max-w-3xl flex-col items-start px-4 py-20 sm:px-6 sm:py-28"
    >
      <p className="t-eyebrow">404 · Report not found</p>
      <h1 className="mt-3 t-h1">This share link isn&apos;t available.</h1>
      <p className="mt-4 max-w-md t-lead">
        The report may have been removed, or the link is incomplete. You can
        run a fresh estimate in under a minute.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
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
