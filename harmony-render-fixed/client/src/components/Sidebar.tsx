import { Album, Clock3, Compass, Heart, Home, Library, Mic2, Music2, Search, Settings, UserRound, X } from 'lucide-react';

const items = [
  ['Inicio', Home],
  ['Buscar', Search],
  ['Biblioteca', Library],
  ['Perfil', UserRound],
  ['Artistas', Mic2],
  ['Albumes', Album],
  ['Playlists', Music2],
  ['Favoritos', Heart],
  ['Historial', Clock3],
  ['Configuracion', Settings]
] as const;

type SidebarProps = {
  active: string;
  onSelect: (view: string) => void;
  mobileOpen?: boolean;
  onClose?: () => void;
};

export function Sidebar({ active, onSelect, mobileOpen = false, onClose }: SidebarProps) {
  const content = (
    <>
      <div className="mb-8 flex items-center justify-between">
        <button onClick={() => { onSelect('Inicio'); onClose?.(); }} className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-aqua text-harmony-bg shadow-glow">
            <Compass size={22} />
          </span>
          <span className="text-2xl font-extrabold tracking-normal">Harmony</span>
        </button>
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full border border-harmony-border text-harmony-muted hover:text-aqua lg:hidden">
          <X size={18} />
        </button>
      </div>
      <nav className="space-y-1">
        {items.map(([item, Icon]) => {
          const isActive = active === item;
          return (
            <button
              key={item}
              onClick={() => { onSelect(item); onClose?.(); }}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold ${isActive ? 'bg-aqua/15 text-aqua' : 'text-harmony-muted hover:bg-white/5 hover:text-aqua light:hover:bg-black/5'}`}
            >
              <Icon size={19} />
              {item}
            </button>
          );
        })}
      </nav>
    </>
  );

  return (
    <>
      <aside className="glass fixed left-4 top-4 z-30 hidden h-[calc(100vh-112px)] w-72 rounded-[24px] p-5 lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 p-4 backdrop-blur-sm lg:hidden">
          <aside className="glass h-full max-w-80 rounded-[24px] p-5">{content}</aside>
        </div>
      )}
    </>
  );
}
