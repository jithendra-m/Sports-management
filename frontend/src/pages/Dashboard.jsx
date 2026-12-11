import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Gavel,
  Radio,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiGet } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import {
  countdownLabel,
  formatCurrency,
  formatDate,
  relativeTime,
  shortScore,
} from '../lib/format';
import {
  Badge,
  EmptyState,
  ErrorState,
  LiveDot,
  LoadingBlock,
  Panel,
  PanelHeader,
  PlayerAvatar,
  SectionHeader,
  StatCard,
  TeamLogo,
} from '../components/ui';

const CHART_COLORS = ['#2563eb', '#22d3ee', '#16a34a', '#f59e0b', '#a855f7', '#ef4444', '#14b8a6'];

// Player registration page (Flask service, mounted at /ipl/* in vercel.json).
const PLAYER_REGISTRATION_URL =
  import.meta.env.VITE_PLAYER_REGISTRATION_URL || '/ipl/register';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-navy-800/95 px-3 py-2 text-xs shadow-panel">
      {label ? <p className="mb-1 font-semibold text-white">{label}</p> : null}
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color }}>
          {entry.name}: <span className="font-semibold">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}

function MatchRow({ match, showResult = false }) {
  const isLive = match.status === 'live';
  return (
    <Link
      to={`/matches/${match._id}`}
      className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-3 transition hover:border-brand/40 hover:bg-brand/5"
    >
      <div className="flex flex-1 items-center gap-2.5">
        <div className="flex items-center gap-2">
          <TeamLogo team={match.teamA} size={34} />
          <span className="hidden text-xs font-semibold text-slate-200 sm:block">{match.teamA?.shortName}</span>
        </div>
        <span className="text-[10px] font-bold uppercase text-slate-500">vs</span>
        <div className="flex items-center gap-2">
          <TeamLogo team={match.teamB} size={34} />
          <span className="hidden text-xs font-semibold text-slate-200 sm:block">{match.teamB?.shortName}</span>
        </div>
      </div>

      <div className="flex flex-col items-end gap-1">
        {isLive ? <LiveDot /> : <Badge tone={match.status}>{match.status}</Badge>}
        <span className="text-xs font-semibold text-white">
          {showResult
            ? `${shortScore(match.sport, match.scoreA)} - ${shortScore(match.sport, match.scoreB)}`
            : `${countdownLabel(match.date)}`}
        </span>
        <span className="text-[10px] text-slate-500">{formatDate(match.date)}</span>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { user, canManage } = useAuth();
  const [summary, setSummary] = useState(null);
  const [scoring, setScoring] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [summaryData, scoringData] = await Promise.all([
        apiGet('/dashboard/summary'),
        apiGet('/stats/scoring').catch(() => ({ trend: [] })),
      ]);
      setSummary(summaryData);
      setScoring(scoringData.trend || []);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Any real-time change to matches or the auction refreshes the dashboard.
  useSocketEvent(SOCKET_EVENTS.MATCH_UPDATE, () => load());
  useSocketEvent(SOCKET_EVENTS.AUCTION_UPDATE, () => load());

  if (error) return <ErrorState error={error} onRetry={load} />;

  const stats = summary?.stats || {};
  const activeAuction = summary?.activeAuction;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Control centre"
        title="League Dashboard"
        subtitle="Live overview of players, teams, auctions and matches across every sport in the league."
        actions={
          <>
            {!canManage ? (
              <a href={PLAYER_REGISTRATION_URL} className="btn-success btn-sm" id="playerRegistrationBtn">
                <UserPlus size={14} /> Player Registration
              </a>
            ) : null}
            <Link to="/live" className="btn-ghost btn-sm">
              <Radio size={14} /> Live centre
            </Link>
            {user?.role !== 'player' ? (
              <Link to="/auction" className="btn-primary btn-sm">
                <Gavel size={14} /> Auction room
              </Link>
            ) : null}
          </>
        }
      />

      {/* Headline stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Total Players" value={stats.totalPlayers ?? '—'} hint="Registered across all sports" delay={0} />
        <StatCard icon={Trophy} label="Total Teams" value={stats.totalTeams ?? '—'} hint="Franchises & clubs" tone="cyan" delay={60} />
        <StatCard
          icon={CalendarDays}
          label="Total Matches"
          value={stats.totalMatches ?? '—'}
          hint={`${stats.liveMatches ?? 0} live · ${stats.upcomingMatches ?? 0} upcoming`}
          tone="green"
          delay={120}
        />
        <StatCard
          icon={ShieldCheck}
          label="Pending Approvals"
          value={stats.pendingPlayers ?? '—'}
          hint={`${stats.totalTournaments ?? 0} tournaments running`}
          tone={stats.pendingPlayers ? 'amber' : 'brand'}
          delay={180}
        />
      </div>

      {/* Active auction strip */}
      {activeAuction ? (
        <Panel className="overflow-hidden">
          <div className="flex flex-col gap-4 bg-gradient-to-r from-brand/20 via-transparent to-accent/10 p-5 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand/25 text-brand-glow ring-1 ring-brand/40">
                <Gavel size={22} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-glow">Auction live</p>
                  <LiveDot label="ON AIR" />
                </div>
                <h3 className="mt-0.5 font-display text-xl font-bold uppercase text-white">{activeAuction.name}</h3>
              </div>
            </div>

            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-navy-900/60 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">On the block</p>
                <p className="mt-1 truncate text-sm font-semibold text-white">{activeAuction.currentPlayer?.name || 'Waiting…'}</p>
                <p className="text-xs text-slate-400">{activeAuction.currentPlayer?.position}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-navy-900/60 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Highest bid</p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {activeAuction.currentBid ? formatCurrency(activeAuction.currentBid) : 'No bids yet'}
                </p>
                <p className="text-xs text-slate-400">
                  Base {formatCurrency(activeAuction.currentPlayer?.basePrice || activeAuction.currentBasePrice)}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-navy-900/60 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Leading team</p>
                <p className="mt-1 truncate text-sm font-semibold text-white">{activeAuction.currentBidder?.name || '—'}</p>
                <p className="text-xs text-slate-400">
                  {activeAuction.currentBidder ? `Purse ${formatCurrency(activeAuction.currentBidder.purseRemaining)}` : 'Awaiting bids'}
                </p>
              </div>
            </div>

            {user?.role !== 'player' ? (
              <Link to={`/auction/${activeAuction._id}`} className="btn-primary self-start lg:self-center">
                Enter auction room <ArrowUpRight size={15} />
              </Link>
            ) : null}
          </div>
        </Panel>
      ) : null}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Scoring trend"
            subtitle="Combined runs / goals / points across recent completed matches"
            actions={<Badge tone="muted">{scoring.length} matches</Badge>}
          />
          {loading ? (
            <LoadingBlock label="Loading scoring trend…" rows={2} />
          ) : scoring.length ? (
            <div className="h-[280px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scoring}>
                  <defs>
                    <linearGradient id="scoreA" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.65} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="scoreB" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                  <Area type="monotone" dataKey="scoreA" name="Team A" stroke="#2563eb" fill="url(#scoreA)" strokeWidth={2} />
                  <Area type="monotone" dataKey="scoreB" name="Team B" stroke="#22d3ee" fill="url(#scoreB)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No completed matches yet" message="Score data will appear here once matches finish." />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Squad composition" subtitle="Players grouped by sport" />
          {loading ? (
            <LoadingBlock label="Loading breakdown…" rows={2} />
          ) : summary?.charts?.sportBreakdown?.length ? (
            <div className="h-[280px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.charts.sportBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="52%"
                    outerRadius="80%"
                    paddingAngle={3}
                    stroke="rgba(5,8,15,0.8)"
                  >
                    {summary.charts.sportBreakdown.map((entry, index) => (
                      <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No player data" />
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Recent results"
            subtitle="Latest completed fixtures"
            actions={
              <Link to="/matches?status=completed" className="btn-ghost btn-sm">
                All matches
              </Link>
            }
          />
          {loading ? (
            <LoadingBlock rows={4} />
          ) : summary?.recentResults?.length ? (
            <div className="space-y-2 p-4">
              {summary.recentResults.map((m) => (
                <MatchRow key={m._id} match={m} showResult />
              ))}
            </div>
          ) : (
            <EmptyState title="No results yet" />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Upcoming fixtures" subtitle="Next matches on the calendar" actions={<Clock3 size={15} className="text-slate-500" />} />
          {loading ? (
            <LoadingBlock rows={4} />
          ) : summary?.upcomingMatches?.length ? (
            <div className="space-y-2 p-4">
              {summary.upcomingMatches.map((m) => (
                <MatchRow key={m._id} match={m} />
              ))}
            </div>
          ) : (
            <EmptyState title="Nothing scheduled" />
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader title="Top performing players" subtitle="Ranked by rating and total points" actions={<UserCheck size={15} className="text-slate-500" />} />
          {loading ? (
            <LoadingBlock rows={4} />
          ) : summary?.topPlayers?.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Player</th>
                    <th>Team</th>
                    <th className="text-center">Mat</th>
                    <th className="text-center">Points</th>
                    <th className="text-right">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.topPlayers.map((p, index) => (
                    <tr key={p._id}>
                      <td className="w-10 text-slate-500">{index + 1}</td>
                      <td>
                        <Link to={`/players/${p._id}`} className="flex items-center gap-3">
                          <PlayerAvatar player={p} size={38} />
                          <span>
                            <span className="block text-sm font-semibold text-white">{p.name}</span>
                            <span className="block text-xs text-slate-400">
                              {p.position} · {p.sport}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td>
                        {p.team ? (
                          <span className="flex items-center gap-2">
                            <TeamLogo team={p.team} size={26} />
                            <span className="text-xs text-slate-300">{p.team.shortName || p.team.name}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Free agent</span>
                        )}
                      </td>
                      <td className="text-center">{p.stats?.matches ?? 0}</td>
                      <td className="text-center font-semibold text-white">{p.stats?.points ?? 0}</td>
                      <td className="text-right">
                        <Badge tone="upcoming">{(p.stats?.rating ?? 0).toFixed(1)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No player statistics" />
          )}
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Team standings" subtitle="Top franchises by points" />
            {loading ? (
              <LoadingBlock rows={3} />
            ) : summary?.topTeams?.length ? (
              <div className="h-[220px] p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.topTeams.map((t) => ({ name: t.shortName || t.name, points: t.stats?.points || 0, won: t.stats?.won || 0 }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="points" name="Points" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState title="No standings" />
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Upcoming tournaments" subtitle="Season calendar" />
            {loading ? (
              <LoadingBlock rows={3} />
            ) : summary?.upcomingTournaments?.length ? (
              <ul className="space-y-2 p-4">
                {summary.upcomingTournaments.map((t) => (
                  <li key={t._id} className="rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-white">{t.name}</p>
                      <Badge tone={t.status}>{t.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {t.sport} · {formatDate(t.startDate)} → {formatDate(t.endDate)}
                    </p>
                    <p className="mt-1 text-xs text-brand-glow">{formatCurrency(t.prizePool)} prize pool</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No upcoming tournaments" />
            )}
          </Panel>
        </div>
      </div>

      <p className="pb-2 text-center text-[11px] text-slate-600">
        Dashboard refreshed {relativeTime(new Date())} · data streams live over Socket.IO
      </p>
    </div>
  );
}
