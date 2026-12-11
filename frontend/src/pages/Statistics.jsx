import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, ShieldCheck, Trophy, Users } from 'lucide-react';
import { apiGet } from '../lib/api';
import { SPORTS } from '../lib/constants';
import { classNames, formatNumber } from '../lib/format';
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Panel,
  PanelHeader,
  PlayerAvatar,
  ProgressBar,
  SectionHeader,
  Select,
  StatCard,
  Tabs,
  TeamLogo,
} from '../components/ui';

const METRICS = [
  { value: 'runs', label: 'Runs' },
  { value: 'goals', label: 'Goals' },
  { value: 'wickets', label: 'Wickets' },
  { value: 'points', label: 'Points' },
  { value: 'rating', label: 'Rating' },
];

const CHART_COLORS = ['#2563eb', '#22d3ee', '#16a34a', '#f59e0b', '#a855f7', '#ef4444', '#14b8a6'];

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

function RankMedal({ rank }) {
  const tones = {
    1: 'bg-warn text-navy-950',
    2: 'bg-slate-300 text-navy-950',
    3: 'bg-amber-700 text-white',
  };
  return (
    <span className={classNames('grid h-7 w-7 place-items-center rounded-full text-xs font-bold', tones[rank] || 'bg-white/5 text-slate-400')}>
      {rank}
    </span>
  );
}

export default function Statistics() {
  const [metric, setMetric] = useState('runs');
  const [sport, setSport] = useState('');

  const [overview, setOverview] = useState(null);
  const [teams, setTeams] = useState([]);
  const [scoring, setScoring] = useState([]);
  const [playerStatus, setPlayerStatus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [leaderboard, setLeaderboard] = useState([]);
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState(null);

  const loadStatic = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewData, teamsRes, scoringRes, summaryRes] = await Promise.all([
        apiGet('/stats/overview'),
        apiGet('/stats/teams').catch(() => ({ teams: [] })),
        apiGet('/stats/scoring').catch(() => ({ trend: [] })),
        apiGet('/dashboard/summary').catch(() => null),
      ]);
      setOverview(overviewData);
      setTeams(teamsRes.teams || []);
      setScoring(scoringRes.trend || []);
      setPlayerStatus(summaryRes?.charts?.playerStatus || []);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBoard = useCallback(async () => {
    setBoardLoading(true);
    try {
      const data = await apiGet('/stats/players', { metric, sport: sport || undefined, limit: 20 });
      setLeaderboard(data.leaderboard || []);
      setBoardError(null);
    } catch (err) {
      setBoardError(err);
    } finally {
      setBoardLoading(false);
    }
  }, [metric, sport]);

  useEffect(() => {
    loadStatic();
  }, [loadStatic]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  if (error) return <ErrorState error={error} onRetry={loadStatic} />;

  const totals = overview?.totals || {};
  const bySport = overview?.bySport || [];
  const statusMap = Object.fromEntries((overview?.matchesByStatus || []).map((s) => [s.status, s.count]));
  const sportHint = bySport.slice(0, 2).map((s) => `${s.sport} ${s.players}`).join(' · ') || 'Across every sport';
  const metricLabel = METRICS.find((m) => m.value === metric)?.label || 'Value';
  const topValue = leaderboard[0]?.value || 0;
  const top10 = leaderboard.slice(0, 10).map((entry) => ({ name: entry.name, value: entry.value }));

  const teamPoints = teams.map((t) => ({ name: t.shortName || t.name, points: t.points || 0, color: t.color }));
  const teamRecord = teams.slice(0, 8).map((t) => ({
    name: t.shortName || t.name,
    won: t.won || 0,
    lost: t.lost || 0,
    drawn: t.drawn || 0,
  }));

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Analytics"
        title="Statistics & Analytics"
        subtitle="Deep dive into player performance, team standings and scoring trends across the league."
        actions={<Badge tone="upcoming">{SPORTS.length} sports tracked</Badge>}
      />

      {/* Headline stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Total Players" value={totals.players ?? '—'} hint={sportHint} delay={0} />
        <StatCard icon={Trophy} label="Total Teams" value={totals.teams ?? '—'} hint={`${bySport.length || 0} sports in play`} tone="cyan" delay={60} />
        <StatCard
          icon={CalendarDays}
          label="Total Matches"
          value={totals.matches ?? '—'}
          hint={`${statusMap.live || 0} live · ${statusMap.upcoming || 0} upcoming`}
          tone="green"
          delay={120}
        />
        <StatCard icon={ShieldCheck} label="Tournaments" value={totals.tournaments ?? '—'} hint="Season events" tone="amber" delay={180} />
      </div>

      {/* Leaderboard */}
      <Panel>
        <PanelHeader
          title="Player leaderboard"
          subtitle={`Top performers ranked by ${metricLabel.toLowerCase()}`}
          actions={
            <div className="w-44">
              <Select value={sport} onChange={(e) => setSport(e.target.value)}>
                <option value="">All sports</option>
                {SPORTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
          }
        />
        <div className="border-b border-white/5 px-5 py-3">
          <Tabs tabs={METRICS} value={metric} onChange={setMetric} />
        </div>

        {boardLoading ? (
          <LoadingBlock label="Crunching the numbers…" rows={5} />
        ) : boardError ? (
          <ErrorState error={boardError} onRetry={loadBoard} />
        ) : leaderboard.length ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Player</th>
                    <th>Team</th>
                    <th className="text-center">{metricLabel}</th>
                    <th className="w-40">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry) => (
                    <tr key={entry._id || entry.playerId}>
                      <td>
                        <RankMedal rank={entry.rank} />
                      </td>
                      <td>
                        <Link to={`/players/${entry.playerId || entry._id}`} className="flex items-center gap-3">
                          <PlayerAvatar player={entry} size={38} />
                          <span>
                            <span className="block text-sm font-semibold text-white">{entry.name}</span>
                            <span className="block text-xs text-slate-400">
                              {entry.sport}
                              {entry.position ? ` · ${entry.position}` : ''}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td>
                        {entry.team ? (
                          <span className="flex items-center gap-2">
                            <TeamLogo team={entry.team} size={26} />
                            <span className="text-xs text-slate-300">{entry.team.shortName || entry.team.name}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Free agent</span>
                        )}
                      </td>
                      <td className="text-center">
                        <Badge tone="upcoming">{formatNumber(entry.value)}</Badge>
                      </td>
                      <td>
                        <ProgressBar value={entry.value} max={topValue} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {top10.length ? (
              <div className="border-t border-white/5">
                <p className="px-5 pt-4 text-xs font-bold uppercase tracking-wide text-slate-400">
                  Top {top10.length} by {metricLabel.toLowerCase()}
                </p>
                <div className="h-[280px] p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={top10} layout="vertical" margin={{ left: 8, right: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis type="number" stroke="#64748b" tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} width={96} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                      <Bar dataKey="value" name={metricLabel} radius={[0, 6, 6, 0]}>
                        {top10.map((entry, index) => (
                          <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState title="No leaderboard data" message="Try a different sport or metric." />
        )}
      </Panel>

      {/* Scoring trend + player status */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Scoring trend"
            subtitle="Runs / goals / points across recent matches"
            actions={<Badge tone="muted">{scoring.length} matches</Badge>}
          />
          {loading ? (
            <LoadingBlock label="Loading scoring trend…" rows={2} />
          ) : scoring.length ? (
            <div className="h-[280px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoring}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                  <Line type="monotone" dataKey="scoreA" name="Team A" stroke="#2563eb" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="scoreB" name="Team B" stroke="#22d3ee" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No scoring data yet" message="The trend appears once matches are completed." />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Player status" subtitle="League-wide distribution" />
          {loading ? (
            <LoadingBlock label="Loading distribution…" rows={2} />
          ) : playerStatus.length ? (
            <div className="h-[280px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={playerStatus}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="52%"
                    outerRadius="80%"
                    paddingAngle={3}
                    stroke="rgba(5,8,15,0.8)"
                  >
                    {playerStatus.map((entry, index) => (
                      <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No status data" message="Player status breakdown is unavailable." />
          )}
        </Panel>
      </div>

      {/* Team comparison */}
      <Panel>
        <PanelHeader title="Team comparison" subtitle="Standings points and win / loss record" />
        {loading ? (
          <LoadingBlock label="Loading team data…" rows={3} />
        ) : teams.length ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <p className="px-4 pt-4 text-xs font-bold uppercase tracking-wide text-slate-400">Points by team</p>
              <div className="h-[280px] p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamPoints}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Bar dataKey="points" name="Points" radius={[6, 6, 0, 0]}>
                      {teamPoints.map((entry) => (
                        <Cell key={entry.name} fill={entry.color || '#2563eb'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <p className="px-4 pt-4 text-xs font-bold uppercase tracking-wide text-slate-400">Top 8 · won / lost / drawn</p>
              <div className="h-[280px] p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamRecord}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                    <Bar dataKey="won" name="Won" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="lost" name="Lost" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="drawn" name="Drawn" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ) : (
          <EmptyState title="No team data" message="Team standings will appear once teams have played matches." />
        )}
      </Panel>
    </div>
  );
}
