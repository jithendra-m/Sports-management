import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/layout/Layout';
import { useAuth } from './context/AuthContext';
import { Spinner } from './components/ui';

import Dashboard from './pages/Dashboard';
import LiveScore from './pages/LiveScore';
import Matches from './pages/Matches';
import MatchDetail from './pages/MatchDetail';
import Players from './pages/Players';
import PlayerDetail from './pages/PlayerDetail';
import Teams from './pages/Teams';
import TeamDetail from './pages/TeamDetail';
import Auctions from './pages/Auctions';
import AuctionRoom from './pages/AuctionRoom';
import Statistics from './pages/Statistics';
import AdminPanel from './pages/AdminPanel';
import Login from './pages/Login';

function RequireAuth({ children, adminOnly = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-400">
        <Spinner /> Verifying session…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (adminOnly && !isAdmin) {
    return (
      <div className="mx-auto max-w-lg panel p-8 text-center">
        <h2 className="font-display text-2xl font-bold uppercase text-white">Access restricted</h2>
        <p className="mt-2 text-sm text-slate-400">
          This area requires the <span className="font-semibold text-white">Administrator</span> role. You are signed in
          with limited permissions.
        </p>
        <Link to="/" className="btn-primary mt-5">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return children;
}

function RequireAuctionAccess({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-400">
        <Spinner /> Verifying session…
      </div>
    );
  }

  if (user?.role === 'player') {
    return (
      <div className="mx-auto max-w-lg panel p-8 text-center">
        <h2 className="font-display text-2xl font-bold uppercase text-white">Auction room restricted</h2>
        <p className="mt-2 text-sm text-slate-400">
          The auction room is not available to the <span className="font-semibold text-white">Player</span> role.
        </p>
        <Link to="/" className="btn-primary mt-5">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return children;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-lg panel p-10 text-center">
      <p className="font-display text-6xl font-bold text-brand-glow">404</p>
      <h2 className="mt-2 font-display text-2xl font-bold uppercase text-white">Page out of bounds</h2>
      <p className="mt-2 text-sm text-slate-400">The page you are looking for does not exist or has been moved.</p>
      <Link to="/" className="btn-primary mt-5">
        Return to dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/live" element={<LiveScore />} />
        <Route path="/matches" element={<Matches />} />
        <Route path="/matches/:id" element={<MatchDetail />} />
        <Route path="/players" element={<Players />} />
        <Route path="/players/:id" element={<PlayerDetail />} />
        <Route path="/teams" element={<Teams />} />
        <Route path="/teams/:id" element={<TeamDetail />} />
        <Route
          path="/auction"
          element={
            <RequireAuctionAccess>
              <Auctions />
            </RequireAuctionAccess>
          }
        />
        <Route
          path="/auction/:id"
          element={
            <RequireAuctionAccess>
              <AuctionRoom />
            </RequireAuctionAccess>
          }
        />
        <Route path="/statistics" element={<Statistics />} />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <AdminPanel />
            </RequireAuth>
          }
        />
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
