import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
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
  ArrowLeft,
  Crown,
  MapPin,
  Plus,
  Trash2,
  Trophy,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { apiDelete, apiGet, apiPost } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, shortScore } from '../lib/format';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  LoadingBlock,
  Modal,
  Panel,
  PanelHeader,
  PlayerAvatar,
  ProgressBar,
  SectionHeader,
  Select,
  StatCard,
  TeamLogo,
} from '../components/ui';

const RESULT_TONES = { Won: 'completed', Lost: 'live', Drawn: 'warn', '—': 'muted' };
const DONUT_COLORS = ['#16a34a', '#ef4444', '#f59e0b'];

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

export default function TeamDetail() {
  const { id } = useParams();
  const { canManage } = useAuth();
  const toast = useToast();

  const [team, setTeam] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [addOpen, setAddOpen] = useState(false);
  const [availablePlayers, setAvailablePlayers] = useState([]);
  const [addLoading, setAddLoading] = useState(false);
  const [playerToAdd, setPlayerToAdd] = useState('');
  const [adding, setAdding] = useState(false);

  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet(`/teams/${id}`);
      setTeam(data.team);
      setMatches(data.matches || []);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = async () => {
    setAddOpen(true);
    setPlayerToAdd('');
    setAddLoading(true);
    try {
      const data = await apiGet('/players', { limit: 100, status: 'available' });
      const pool = data.players || [];
      setAvailablePlayers(team?.sport ? pool.filter((p) => p.sport === team.sport) : pool);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddLoading(false);
    }
  };

  const addPlayer = async () => {
    if (!playerToAdd) {
      toast.warning('Select a player to add.');
      return;
    }
    setAdding(true);
    try {
      await apiPost(`/teams/${id}/players`, { playerId: playerToAdd });
      toast.success('Player added to roster');
      setAddOpen(false);
      setPlayerToAdd('');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  };

  const confirmRemove = async () => {
    setRemoving(true);
    try {
      await apiDelete(`/teams/${id}/players/${removeTarget._id}`);
      toast.success('Player removed from roster');
      setRemoveTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRemoving(false);
    }
  };

  const donutData = useMemo(() => {
    if (!team) return [];
    const stats = team.stats || {};
    return [
      { name: 'Won', value: stats.won || 0 },
      { name: 'Lost', value: stats.lost || 0 },
      { name: 'Drawn', value: stats.drawn || 0 },
    ].filter((entry) => entry.value > 0);
  }, [team]);

  if (loading) {
    return (
      <Panel>
        <LoadingBlock label="Loading team…" rows={5} />
      </Panel>
    );
  }
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!team) return <EmptyState title="Team not found" icon={Trophy} />;

  const stats = team.stats || {};
  const spent = Math.max(0, (team.budget || 0) - (team.purseRemaining || 0));
  const barData = [
    { name: 'Played', value: stats.played || 0 },
    { name: 'Won', value: stats.won || 0 },
    { name: 'Points', value: stats.points || 0 },
    { name: 'NRR', value: Number(stats.nrr || 0) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/teams" className="btn-ghost btn-sm">
          <ArrowLeft size={14} /> Back to teams
        </Link>
        <Badge tone="upcoming">{team.sport}</Badge>
      </div>

      <SectionHeader
        eyebrow={`${team.sport} team`}
        title={team.name}
        subtitle={
          [team.city, team.coach ? `Coach ${team.coach}` : null, team.owner ? `Owner ${team.owner}` : null]
            .filter(Boolean)
            .join(' · ') || 'Team profile'
        }
      />

      {/* Hero */}
      <Panel className="overflow-hidden">
        <div className="grid gap-6 bg-gradient-to-r from-brand/15 via-transparent to-accent/10 p-6 lg:grid-cols-[280px_1fr]">
          <div className="rounded-2xl border border-white/10 bg-navy-900/60 p-5 text-center">
            <TeamLogo team={team} size={112} className="mx-auto" />
            <h2 className="mt-3 font-display text-2xl font-bold uppercase tracking-wide text-white">{team.name}</h2>
            <p className="text-xs text-slate-400">
              {team.shortName || '—'} · {team.sport}
            </p>
            <div className="mt-4 space-y-1.5 text-left text-xs text-slate-300">
              {team.city ? (
                <p className="flex items-center gap-1.5">
                  <MapPin size={13} /> {team.city}
                </p>
              ) : null}
              {team.coach ? (
                <p className="flex items-center gap-1.5">
                  <UserCog size={13} /> Coach · {team.coach}
                </p>
              ) : null}
              {team.owner ? <p className="flex items-center gap-1.5">Owner · {team.owner}</p> : null}
              <p className="flex items-center gap-1.5">Founded · {team.foundedYear || '—'}</p>
            </div>
            {team.captain ? (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-left">
                <PlayerAvatar player={team.captain} size={36} />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                    <Crown size={11} /> Captain
                  </p>
                  <p className="truncate text-sm font-semibold text-white">{team.captain.name}</p>
                  <p className="truncate text-xs text-slate-400">{team.captain.position || '—'}</p>
                </div>
              </div>
            ) : null}
          </div>

          {/* Budget */}
          <div className="space-y-4">
            <PanelHeader
              title="Team purse"
              subtitle="Auction budget and remaining balance"
              actions={<Wallet size={16} className="text-slate-500" />}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total budget</p>
                <p className="mt-1 font-display text-lg font-bold text-white">{formatCurrency(team.budget)}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Spent</p>
                <p className="mt-1 font-display text-lg font-bold text-amber-200">{formatCurrency(spent)}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Purse remaining</p>
                <p className="mt-1 font-display text-lg font-bold text-green-300">{formatCurrency(team.purseRemaining)}</p>
              </div>
            </div>
            <ProgressBar
              value={team.purseRemaining}
              max={team.budget || 1}
              tone="green"
              label={`Purse remaining · ${formatCurrency(team.purseRemaining)}`}
            />
          </div>
        </div>
      </Panel>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Trophy} label="Played" value={stats.played || 0} delay={0} />
        <StatCard icon={Trophy} label="Won" value={stats.won || 0} tone="green" delay={40} />
        <StatCard icon={Trophy} label="Lost" value={stats.lost || 0} tone="red" delay={80} />
        <StatCard icon={Trophy} label="Drawn" value={stats.drawn || 0} tone="amber" delay={120} />
        <StatCard icon={Crown} label="Points" value={stats.points || 0} tone="cyan" delay={160} />
        <StatCard
          icon={Users}
          label="Win rate"
          value={`${team.winRate ?? 0}%`}
          hint={`NRR ${Number(stats.nrr || 0).toFixed(3)}`}
          delay={200}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="Result breakdown" subtitle="Matches won, lost and drawn" />
          {donutData.length ? (
            <div className="h-[280px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="52%"
                    outerRadius="80%"
                    paddingAngle={3}
                    stroke="rgba(5,8,15,0.8)"
                  >
                    {donutData.map((entry, index) => (
                      <Cell key={entry.name} fill={DONUT_COLORS[index % DONUT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No results yet" message="Played match results will be charted here." />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Team performance" subtitle="Played, won, points and net run rate" />
          {stats.played || stats.points ? (
            <div className="h-[280px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="value" name="Value" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No statistics" message="Team stats are built from completed matches." />
          )}
        </Panel>
      </div>

      {/* Roster */}
      <Panel>
        <PanelHeader
          title="Roster"
          subtitle="Players currently signed to this franchise"
          actions={
            <>
              <Badge tone="muted">{team.players?.length || 0} players</Badge>
              {canManage ? (
                <button className="btn-primary btn-sm" onClick={openAdd}>
                  <Plus size={14} /> Add player
                </button>
              ) : null}
            </>
          }
        />
        {team.players?.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Position</th>
                  <th>Status</th>
                  <th className="text-right">Base</th>
                  <th className="text-right">Sold</th>
                  <th className="text-right">Rating</th>
                  {canManage ? <th className="text-right">Action</th> : null}
                </tr>
              </thead>
              <tbody>
                {team.players.map((player) => (
                  <tr key={player._id}>
                    <td>
                      <Link to={`/players/${player._id}`} className="flex items-center gap-3">
                        <PlayerAvatar player={player} size={36} />
                        <span>
                          <span className="block text-sm font-semibold text-white">{player.name}</span>
                          <span className="block text-xs text-slate-400">{player.playerId || '—'}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="text-xs text-slate-300">{player.position || '—'}</td>
                    <td>
                      <Badge tone={player.status}>{player.status}</Badge>
                    </td>
                    <td className="text-right text-slate-300">{formatCurrency(player.basePrice)}</td>
                    <td className="text-right text-accent-soft">
                      {player.soldPrice ? formatCurrency(player.soldPrice) : '—'}
                    </td>
                    <td className="text-right">
                      <Badge tone="upcoming">{Number(player.stats?.rating || 0).toFixed(1)}</Badge>
                    </td>
                    {canManage ? (
                      <td className="text-right">
                        <button
                          className="btn-ghost btn-sm text-red-300 hover:border-danger/40 hover:bg-danger/10"
                          onClick={() => setRemoveTarget(player)}
                          aria-label={`Remove ${player.name}`}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No players signed"
            message="Add players from the available pool or acquire them at auction."
            icon={Users}
            action={
              canManage ? (
                <button className="btn-primary btn-sm" onClick={openAdd}>
                  <Plus size={14} /> Add player
                </button>
              ) : null
            }
          />
        )}
      </Panel>

      {/* Match history */}
      <Panel>
        <PanelHeader
          title="Match history"
          subtitle="Recent fixtures involving this team"
          actions={<Badge tone="muted">{matches.length} matches</Badge>}
        />
        {matches.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Opponent</th>
                  <th>Tournament</th>
                  <th>Date</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Score</th>
                  <th className="text-right">Result</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((match) => {
                  const isA = String(match.teamA?._id) === String(team._id);
                  const opponent = isA ? match.teamB : match.teamA;
                  const scoreFor = isA ? match.scoreA : match.scoreB;
                  const scoreAgainst = isA ? match.scoreB : match.scoreA;
                  const won = match.result?.winner && String(match.result.winner) === String(team._id);
                  const drawn = match.status === 'completed' && !match.result?.winner;
                  const result = match.status !== 'completed' ? '—' : won ? 'Won' : drawn ? 'Drawn' : 'Lost';
                  return (
                    <tr key={match._id}>
                      <td>
                        <Link to={`/matches/${match._id}`} className="flex items-center gap-3">
                          <TeamLogo team={opponent} size={34} />
                          <span className="text-sm font-semibold text-white">{opponent?.name || 'TBD'}</span>
                        </Link>
                      </td>
                      <td className="text-xs text-slate-300">{match.tournament?.name || 'Friendly'}</td>
                      <td className="text-xs text-slate-400">{formatDate(match.date)}</td>
                      <td className="text-center">
                        <Badge tone={match.status}>{match.status}</Badge>
                      </td>
                      <td className="text-right font-semibold text-white">
                        {shortScore(match.sport, scoreFor)} – {shortScore(match.sport, scoreAgainst)}
                      </td>
                      <td className="text-right">
                        <Badge tone={RESULT_TONES[result]}>{result}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No matches played" message="Fixture history will appear here once this team is scheduled." icon={Trophy} />
        )}
      </Panel>

      {/* Add player modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add player to roster"
        subtitle={`Available ${team.sport} players`}
        size="sm"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setAddOpen(false)} disabled={adding}>
              Cancel
            </button>
            <button className="btn-primary" onClick={addPlayer} disabled={adding || addLoading}>
              {adding ? 'Adding…' : 'Add player'}
            </button>
          </>
        }
      >
        {addLoading ? (
          <LoadingBlock label="Loading available players…" rows={2} />
        ) : availablePlayers.length ? (
          <Field label="Player" required hint="Only available players of this sport are shown">
            <Select value={playerToAdd} onChange={(e) => setPlayerToAdd(e.target.value)}>
              <option value="">Select a player…</option>
              {availablePlayers.map((player) => (
                <option key={player._id} value={player._id}>
                  {player.name} — {player.position || '—'} ({formatCurrency(player.basePrice)})
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <EmptyState title="No available players" message={`No free agents found for ${team.sport}.`} icon={Users} />
        )}
      </Modal>

      {/* Remove confirm */}
      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
        loading={removing}
        title="Remove player"
        confirmLabel="Remove from roster"
        message={removeTarget ? `Remove ${removeTarget.name} from the roster? They will become a free agent.` : ''}
      />
    </div>
  );
}
