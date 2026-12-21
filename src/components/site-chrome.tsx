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
      <rect width="32" height="32" rx="8" fill="#151815" />
      <rect x="7" y="18" width="4" height="7" rx="1" fill="#f5f5f2" fillOpacity="0.45" />
      <rect x="13.5" y="13" width="4" height="12" rx="1" fill="#f5f5f2" fillOpacity="0.72" />
      <rect x="20" y="7" width="4" height="18" rx="1" fill="#f5f5f2" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg"
          aria-label="Meterline — home"
        >
          <LogoMark className="h-7 w-7" />
          <span className="text-[0.9375rem] font-semibold tracking-[-0.015em] text-ink">
            Meterline
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/methodology"
            className="rounded-lg px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink"
          >
            Methodology
          </Link>
          <Link href="/#estimator" className="btn btn-primary btn-sm">
            Estimate spend
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-paper">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark className="h-7 w-7" />
            <span className="text-[0.9375rem] font-semibold tracking-[-0.015em]">
              Meterline
            </span>
          </div>
          <p className="mt-4 max-w-xs t-meta">
            Free LLM cost estimator. No login, no cookies, drafts stay in your
            browser.
          </p>
        </div>

        <div>
          <p className="t-eyebrow">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link
                href="/#estimator"
                className="text-ink-soft transition-colors hover:text-ink"
              >
                Estimator
              </Link>
            </li>
            <li>
              <Link
                href="/methodology"
                className="text-ink-soft transition-colors hover:text-ink"
              >
                Methodology
              </Link>
            </li>
            <li>
              <Link
                href="/methodology#pricing"
                className="text-ink-soft transition-colors hover:text-ink"
              >
                Pricing sources
              </Link>
            </li>
            <li>
              <Link
                href="/methodology#model-tiers"
                className="text-ink-soft transition-colors hover:text-ink"
              >
                Model tiers
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="t-eyebrow">Fine print</p>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink-soft">
            <li>List prices checked {formatDate(PRICES_CHECKED_DATE)}.</li>
            <li>Committed capacity is a flat 20% assumption, not a quote.</li>
            <li>Estimates are directional. Test before switching.</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 t-meta sm:px-6">
          <p>© {new Date().getFullYear()} Meterline</p>
          <p>No cookies. Drafts stay in your browser.</p>
        </div>
      </div>
    </footer>
  );
}
