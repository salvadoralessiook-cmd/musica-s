import { Bell, Menu, Search } from 'lucide-react';

type TopbarProps = {
  query: string;
  setQuery: (value: string) => void;
  setView: (view: string) => void;
  onMenu: () => void;
  onNotify: () => void;
};

export function Topbar({ query, setQuery, setView, onMenu, onNotify }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 mb-5 bg-harmony-bg/82 px-4 py-4 backdrop-blur-xl sm:px-6 lg:ml-72">
      <div className="flex items-center gap-3">
        <button onClick={onMenu} className="grid h-11 w-11 place-items-center rounded-full border border-harmony-border bg-harmony-panel text-aqua lg:hidden">
          <Menu size={20} />
        </button>
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-aqua" size={19} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setView('Buscar');
            }}
            placeholder="Buscar canciones, artistas o albumes"
            className="h-12 w-full rounded-full border border-harmony-border bg-harmony-panel/90 pl-12 pr-4 text-sm text-white outline-none transition focus:border-aqua focus:shadow-glow"
          />
        </div>
        <button onClick={onNotify} className="grid h-12 w-12 place-items-center rounded-full border border-harmony-border bg-harmony-panel text-harmony-muted hover:text-aqua">
          <Bell size={19} />
        </button>
      </div>
    </header>
  );
}
