import Link from "next/link";
import { PRICES_CHECKED_DATE } from "@/lib/catalog";
import { formatDate } from "@/lib/format";

export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      role="img"
      aria-label="Meterline"
      fill="none"
    >
      <rect width="32" height="32" rx="9" fill="#0f1713" />
      <rect x="7" y="18" width="4" height="7" rx="1.2" fill="#cdf27a" />
      <rect x="13.5" y="13" width="4" height="12" rx="1.2" fill="#74b999" />
      <rect x="20" y="7" width="4" height="18" rx="1.2" fill="#f4f1e8" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg"
          aria-label="Meterline LLM cost optimizer — home"
        >
          <LogoMark />
          <span className="flex flex-col leading-none">
            <span className="text-[1.05rem] font-extrabold tracking-[-0.03em] text-ink">
              Meterline
            </span>
            <span className="mt-0.5 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-ink-soft">
              LLM cost optimizer
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/#estimator"
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink sm:inline-flex"
          >
            Estimator
          </Link>
          <Link
            href="/methodology"
            className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink"
          >
            Methodology
          </Link>
          <Link href="/#estimator" className="btn btn-primary btn-sm ml-1">
            Estimate spend
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-paper-deep/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark className="h-6 w-6" />
            <span className="text-base font-extrabold tracking-[-0.03em]">
              Meterline
            </span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
            A free estimator for LLM API workloads: right-size the model, cache
            the repeated prefix, batch what can wait, route the easy requests,
            then commit what remains. Deterministic math, no login.
          </p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-soft">
            Explore
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/#estimator" className="font-semibold hover:text-moss">
                Cost estimator
              </Link>
            </li>
            <li>
              <Link href="/methodology" className="font-semibold hover:text-moss">
                Methodology &amp; lever order
              </Link>
            </li>
            <li>
              <Link
                href="/methodology#pricing"
                className="font-semibold hover:text-moss"
              >
                Pricing sources
              </Link>
            </li>
            <li>
              <Link
                href="/methodology#model-tiers"
                className="font-semibold hover:text-moss"
              >
                Model quality tiers
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-soft">
            Fine print
          </p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
            <li>List prices checked {formatDate(PRICES_CHECKED_DATE)}.</li>
            <li>
              Meterline committed capacity is modelled as a flat 20% off the
              remaining spend — an assumption, not a quote.
            </li>
            <li>
              Estimates are directional. Test recommended models on your own
              evals before switching.
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-ink-soft sm:px-6">
          <p>© {new Date().getFullYear()} Meterline. All estimates are illustrative.</p>
          <p>No cookies. No login. Drafts stay in your browser.</p>
        </div>
      </div>
    </footer>
  );
}
