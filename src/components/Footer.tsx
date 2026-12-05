export type AppRoute = '/' | '/guide' | '/policy';

interface FooterProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ currentRoute, onNavigate }: FooterProps) {
  const year = new Date().getFullYear();

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: AppRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="relative z-10 w-full bg-transparent py-4 px-3 sm:px-6">
      <div className="max-w-6xl 2xl:max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 text-center">
        <p className="text-[11px] sm:text-xs text-[var(--text-secondary)]">
          © {year} HexDrop · Developed by{' '}
          <a
            href="https://thephylax.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
          >
            ThePhylax
          </a>
        </p>

        <nav aria-label="Footer navigation" className="flex items-center gap-4 text-[11px] sm:text-xs">
          <a
            href="/guide"
            onClick={(e) => handleLinkClick(e, '/guide')}
            aria-current={currentRoute === '/guide' ? 'page' : undefined}
            className={`transition-colors ${
              currentRoute === '/guide'
                ? 'font-semibold text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
            }`}
          >
            User Guide
          </a>
          <a
            href="/policy"
            onClick={(e) => handleLinkClick(e, '/policy')}
            aria-current={currentRoute === '/policy' ? 'page' : undefined}
            className={`transition-colors ${
              currentRoute === '/policy'
                ? 'font-semibold text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
            }`}
          >
            Policy
          </a>
        </nav>
      </div>
    </footer>
  );
}
