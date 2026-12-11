import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronRight,
  Gavel,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Radio,
  Shield,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocketStatus } from '../../lib/socket';
import { classNames, initials } from '../../lib/format';
import { apiGet } from '../../lib/api';
import { PlayerAvatar } from '../ui';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/live', label: 'Live Scores', icon: Radio },
  { to: '/matches', label: 'Matches', icon: CalendarDays },
  { to: '/players', label: 'Players', icon: Users },
  { to: '/teams', label: 'Teams', icon: Trophy },
  { to: '/auction', label: 'Player Auction', icon: Gavel },
  { to: '/statistics', label: 'Statistics', icon: BarChart3 },
];

function Brand({ compact = false }) {
  return (
    <Link to="/" className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand to-accent text-white shadow-[0_10px_30px_-12px_rgba(37,99,235,0.95)]">
        <Activity size={20} />
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className="block font-display text-lg font-bold uppercase tracking-widest text-white">SportsHub</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-glow">League Management</span>
        </span>
      ) : null}
    </Link>
  );
}

function SidebarContent({ onNavigate }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  // Players are not allowed into the auction area.
  const navItems = user?.role === 'player' ? NAV_ITEMS.filter((item) => item.to !== '/auction') : NAV_ITEMS;

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto px-4 py-5">
      <Brand />

      <nav className="flex flex-1 flex-col gap-1">
        <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">League</p>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) => classNames('nav-link', isActive && 'nav-link-active')}
          >
            <item.icon size={18} />
            <span className="flex-1">{item.label}</span>
            {location.pathname === item.to ? <ChevronRight size={15} className="opacity-60" /> : null}
          </NavLink>
        ))}

        <p className="mb-2 mt-5 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Control room</p>
        <NavLink to="/admin" onClick={onNavigate} className={({ isActive }) => classNames('nav-link', isActive && 'nav-link-active')}>
          <Shield size={18} />
          <span className="flex-1">Admin Panel</span>
          {!isAuthenticated ? <span className="badge-muted">Locked</span> : isAdmin ? <span className="badge-upcoming">Admin</span> : null}
        </NavLink>
        {!isAuthenticated ? (
          <NavLink to="/login" onClick={onNavigate} className="nav-link">
            <LogIn size={18} />
            <span className="flex-1">Admin Login</span>
          </NavLink>
        ) : null}
      </nav>

      <div className="rounded-2xl border border-brand/25 bg-gradient-to-br from-brand/20 to-transparent p-4">
        <p className="font-display text-sm font-bold uppercase tracking-wide text-white">Season 2026</p>
        <p className="mt-1 text-xs text-slate-300">
          Premier Cricket League &amp; Super Football League are running concurrently. Live data streams automatically.
        </p>
      </div>
    </div>
  );
}

function Topbar({ onOpenSidebar }) {
  const { user, isAuthenticated, logout } = useAuth();
  const connected = useSocketStatus();
  const navigate = useNavigate();
  const [liveCount, setLiveCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      apiGet('/matches/live')
        .then((data) => active && setLiveCount(data.count ?? data.matches?.length ?? 0))
        .catch(() => {});
    load();
    const interval = setInterval(load, 45000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const roleLabel = useMemo(() => (user?.role ? user.role.toUpperCase() : ''), [user]);

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-navy-950/80 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button
          onClick={onOpenSidebar}
          className="rounded-lg border border-white/10 p-2 text-slate-300 transition hover:bg-white/5 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={18} />
        </button>

        <div className="lg:hidden">
          <Brand compact />
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <span className="badge-upcoming">
            <Trophy size={12} /> Season 2026
          </span>
          <Link to="/live" className="badge-live">
            <span className="h-1.5 w-1.5 rounded-full bg-red-400" /> {liveCount} live now
          </Link>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <span
            className={classNames(
              'hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide ring-1 sm:inline-flex',
              connected ? 'bg-pitch/10 text-green-300 ring-pitch/30' : 'bg-danger/10 text-red-300 ring-danger/30'
            )}
            title={connected ? 'Real-time connection active' : 'Real-time connection offline'}
          >
            {connected ? <Wifi size={12} /> : <WifiOff size={12} />}
            {connected ? 'Live' : 'Offline'}
          </span>

          {isAuthenticated ? (
            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5 transition hover:border-brand/40 hover:bg-brand/10"
              >
                <PlayerAvatar player={{ name: user.name, photo: user.avatar }} size={30} />
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-semibold text-white">{user.name}</span>
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-brand-glow">{roleLabel}</span>
                </span>
              </button>
              {menuOpen ? (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden />
                  <div className="absolute right-0 z-20 mt-2 w-56 animate-fade-up rounded-xl border border-white/10 bg-navy-800 p-2 shadow-panel">
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                      <p className="truncate text-xs text-slate-400">{user.email}</p>
                    </div>
                    <div className="divider my-1" />
                    <Link
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 transition hover:bg-white/5"
                    >
                      <Shield size={15} /> Admin Panel
                    </Link>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                        navigate('/login');
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-300 transition hover:bg-danger/10"
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <Link to="/login" className="btn-primary btn-sm">
              <LogIn size={14} /> Admin Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setSidebarOpen(false), [pathname]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen border-r border-white/5 bg-navy-900/70 backdrop-blur-xl lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/80 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} aria-hidden />
          <aside className="relative h-full w-[280px] animate-slide-in border-r border-white/10 bg-navy-900">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
            <SidebarContent onNavigate={() => setSidebarOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col">
        <Topbar onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="border-t border-white/5 px-4 py-5 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
          SportsHub League Management Platform · React · Node/Express · MongoDB · Socket.IO · © {new Date().getFullYear()}
        </footer>
      </div>
    </div>
  );
}
