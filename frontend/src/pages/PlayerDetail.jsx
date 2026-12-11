import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Award, Ban, Check, Pencil, Star, TrendingUp, Trophy, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiGet, apiPatch, apiPut } from '../lib/api';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { PLAYER_STATUSES, POSITIONS_BY_SPORT, SPORTS } from '../lib/constants';
import { formatCurrency, formatDate, shortScore } from '../lib/format';
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  Panel,
  PanelHeader,
  PlayerAvatar,
  SectionHeader,
  Select,
  Spinner,
  StatCard,
  TeamLogo,
  Textarea,
} from '../components/ui';

const PLAYER_STATUS_TONES = {
  available: 'upcoming',
  sold: 'completed',
  pending: 'warn',
  unsold: 'muted',
  rejected: 'muted',
};

const PIE_COLORS = { Won: '#16a34a', Lost: '#ef4444' };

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

/** Player's own team score for a match, in a sport-aware unit. */
function matchScoreValue(sport, score) {
  if (!score) return 0;
  if (sport === 'Football' || sport === 'Hockey') return score.goals ?? 0;
  if (sport === 'Cricket') return score.runs ?? 0;
  if (sport === 'Basketball') return score.points ?? 0;
  return score.points ?? score.runs ?? 0;
}

function sportStatItems(sport, stats) {
  if (sport === 'Cricket') {
    return [
      { label: 'Runs', value: stats.runs ?? 0 },
      { label: 'Wickets', value: stats.wickets ?? 0 },
    ];
  }
  if (sport === 'Football') {
    return [
      { label: 'Goals', value: stats.goals ?? 0 },
      { label: 'Assists', value: stats.assists ?? 0 },
    ];
  }
  return [{ label: 'Points', value: stats.points ?? 0 }];
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold text-white">{value ?? '—'}</p>
    </div>
  );
}

function MiniStat({ label, value, tone = 'text-white' }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

/* ------------------------------ Edit modal ------------------------------- */
const emptyForm = () => ({
  name: '',
  age: '',
  sport: 'Cricket',
  position: '',
  country: 'India',
  previousTeam: '',
  basePrice: '',
  photo: '',
  jerseyNumber: '',
  bio: '',
  status: 'pending',
  matches: '0',
  wins: '0',
  losses: '0',
  points: '0',
  runs: '0',
  wickets: '0',
  goals: '0',
  assists: '0',
  rating: '0',
});

function formFromPlayer(player) {
  const s = player?.stats || {};
  const n = (v) => (v != null ? String(v) : '0');
  return {
    name: player?.name || '',
    age: player?.age != null ? String(player.age) : '',
    sport: player?.sport || 'Cricket',
    position: player?.position || '',
    country: player?.country || 'India',
    previousTeam: player?.previousTeam || '',
    basePrice: player?.basePrice != null ? String(player.basePrice) : '',
    photo: player?.photo || '',
    jerseyNumber: player?.jerseyNumber != null ? String(player.jerseyNumber) : '',
    bio: player?.bio || '',
    status: player?.status || 'pending',
    matches: n(s.matches),
    wins: n(s.wins),
    losses: n(s.losses),
    points: n(s.points),
    runs: n(s.runs),
    wickets: n(s.wickets),
    goals: n(s.goals),
    assists: n(s.assists),
    rating: n(s.rating),
  };
}

function PlayerEditModal({ open, onClose, player, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(player ? formFromPlayer(player) : emptyForm());
    setErrors({});
  }, [open, player]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSport = (e) => {
    const sport = e.target.value;
    setForm((f) => ({
      ...f,
      sport,
      position: (POSITIONS_BY_SPORT[sport] || []).includes(f.position) ? f.position : '',
    }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Name is required';
    const age = Number(form.age);
    if (form.age === '' || Number.isNaN(age)) next.age = 'Age is required';
    else if (age < 10 || age > 60) next.age = 'Age must be between 10 and 60';
    if (!form.sport) next.sport = 'Sport is required';
    if (form.basePrice !== '' && Number(form.basePrice) < 0) next.basePrice = 'Base price cannot be negative';
    const rating = Number(form.rating);
    if (form.rating !== '' && (Number.isNaN(rating) || rating < 0 || rating > 10)) {
      next.rating = 'Rating must be between 0 and 10';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    setSaving(true);
    const num = (v) => Number(v) || 0;
    try {
      const payload = {
        name: form.name.trim(),
        age: Number(form.age),
        sport: form.sport,
        position: form.position,
        country: form.country,
        previousTeam: form.previousTeam,
        basePrice: Number(form.basePrice) || 0,
        photo: form.photo,
        jerseyNumber: form.jerseyNumber === '' ? undefined : Number(form.jerseyNumber),
        bio: form.bio,
        status: form.status,
        stats: {
          matches: num(form.matches),
          wins: num(form.wins),
          losses: num(form.losses),
          points: num(form.points),
          runs: num(form.runs),
          wickets: num(form.wickets),
          goals: num(form.goals),
          assists: num(form.assists),
          rating: num(form.rating),
        },
      };
      await apiPut(`/players/${player._id}`, payload);
      toast.success('Player updated');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const statFields = [
    ['matches', 'Matches'],
    ['wins', 'Wins'],
    ['losses', 'Losses'],
    ['points', 'Points'],
    ['runs', 'Runs'],
    ['wickets', 'Wickets'],
    ['goals', 'Goals'],
    ['assists', 'Assists'],
    ['rating', 'Rating'],
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit player"
      subtitle={player ? `Updating ${player.name}` : ''}
      size="lg"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit} disabled={saving}>
            {saving ? <Spinner size={15} /> : null}
            Save changes
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required error={errors.name}>
          <Input value={form.name} onChange={set('name')} />
        </Field>
        <Field label="Age" required error={errors.age} hint="Between 10 and 60">
          <Input type="number" min="10" max="60" value={form.age} onChange={set('age')} />
        </Field>
        <Field label="Sport" required error={errors.sport}>
          <Select value={form.sport} onChange={handleSport}>
            {SPORTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Position">
          <Select value={form.position} onChange={set('position')}>
            <option value="">Select position…</option>
            {(POSITIONS_BY_SPORT[form.sport] || []).map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Country">
          <Input value={form.country} onChange={set('country')} />
        </Field>
        <Field label="Previous team">
          <Input value={form.previousTeam} onChange={set('previousTeam')} />
        </Field>
        <Field label="Base price (₹)" error={errors.basePrice}>
          <Input type="number" min="0" value={form.basePrice} onChange={set('basePrice')} />
        </Field>
        <Field label="Jersey number">
          <Input type="number" min="0" value={form.jerseyNumber} onChange={set('jerseyNumber')} />
        </Field>
        <Field label="Photo URL" className="sm:col-span-2">
          <Input value={form.photo} onChange={set('photo')} placeholder="https://…" />
        </Field>
        <Field label="Bio" className="sm:col-span-2">
          <Textarea rows={3} value={form.bio} onChange={set('bio')} />
        </Field>
        <Field label="Status">
          <Select value={form.status} onChange={set('status')}>
            {PLAYER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="mt-6">
        <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-300">Statistics</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {statFields.map(([key, label]) => (
            <Field key={key} label={label} error={errors[key]}>
              <Input type="number" min="0" value={form[key]} onChange={set(key)} />
            </Field>
          ))}
        </div>
      </div>
    </Modal>
  );
}

/* -------------------------------- Page ----------------------------------- */
export default function PlayerDetail() {
  const { id } = useParams();
  const { canManage } = useAuth();
  const toast = useToast();

  const [player, setPlayer] = useState(null);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const [playerData, historyData] = await Promise.all([
          apiGet(`/players/${id}`),
          apiGet(`/players/${id}/history`),
        ]);
        setPlayer(playerData.player);
        setHistory(historyData.history || []);
        setSummary(historyData.summary || playerData.player?.stats || null);
        setError(null);
      } catch (err) {
        setError(err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    load();
  }, [load]);

  useSocketEvent(SOCKET_EVENTS.PLAYER_UPDATE, () => load({ silent: true }));

  const changeStatus = async (nextStatus, label) => {
    setBusy(true);
    try {
      await apiPatch(`/players/${id}/status`, { status: nextStatus });
      toast.success(label);
      await load({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Panel>
        <LoadingBlock label="Loading player profile…" rows={5} />
      </Panel>
    );
  }
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!player) return <EmptyState title="Player not found" />;

  const stats = summary || player.stats || {};
  const matches = stats.matches || 0;
  const wins = stats.wins || 0;
  const losses = stats.losses || 0;
  const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0;

  /* ------------------------------ chart data ------------------------------ */
  const radarMetrics = [
    { key: 'runs', label: 'Runs' },
    { key: 'wickets', label: 'Wickets' },
    { key: 'goals', label: 'Goals' },
    { key: 'assists', label: 'Assists' },
    { key: 'wins', label: 'Wins' },
    { key: 'rating', label: 'Rating' },
  ];
  const radarValues = radarMetrics.map((m) => Number(stats[m.key]) || 0);
  const radarMax = Math.max(...radarValues, 0);
  const radarData = radarMetrics.map((m, i) => ({
    metric: m.label,
    value: radarMax > 0 ? Math.round((radarValues[i] / radarMax) * 100) : 0,
  }));

  const pieData = [
    { name: 'Won', value: wins },
    { name: 'Lost', value: losses },
  ].filter((d) => d.value > 0);

  const recent = history.slice(0, 10);
  const barData = recent.map((h) => ({
    name: h.opponent?.shortName || h.opponent?.name || 'OPP',
    score: matchScoreValue(h.sport, h.scoreFor),
  }));
  const barHasData = barData.length > 0 && barData.some((d) => d.score > 0);

  /* --------------------------- breakdown blocks --------------------------- */
  const sportItems = sportStatItems(player.sport, stats);
  const genericItems = [
    { label: 'Matches played', value: matches },
    { label: 'Wins', value: wins },
    { label: 'Losses', value: losses },
    { label: 'Rating', value: (stats.rating ?? 0).toFixed(1) },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Player profile"
        title={player.name}
        subtitle={`${player.sport}${player.position ? ` · ${player.position}` : ''}`}
        actions={
          <>
            <Link to="/players" className="btn-ghost btn-sm">
              <ArrowLeft size={14} /> Back to players
            </Link>
            {canManage ? (
              <button className="btn-primary btn-sm" onClick={() => setEditOpen(true)}>
                <Pencil size={14} /> Edit player
              </button>
            ) : null}
            {canManage && player.status === 'pending' ? (
              <>
                <button
                  className="btn-success btn-sm"
                  disabled={busy}
                  onClick={() => changeStatus('available', `${player.name} approved`)}
                >
                  <Check size={14} /> Approve
                </button>
                <button
                  className="btn-ghost btn-sm"
                  disabled={busy}
                  onClick={() => changeStatus('rejected', `${player.name} rejected`)}
                >
                  <Ban size={14} /> Reject
                </button>
              </>
            ) : null}
          </>
        }
      />

      {/* Hero */}
      <Panel className="overflow-hidden">
        <div className="grid gap-5 p-5 lg:grid-cols-[240px_1fr]">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-brand/25 via-navy-800 to-navy-900 p-5 text-center">
            <PlayerAvatar player={player} size={128} className="mx-auto" />
            <h1 className="mt-3 font-display text-2xl font-bold uppercase tracking-wide text-white">{player.name}</h1>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{player.playerId || '—'}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <Badge tone={PLAYER_STATUS_TONES[player.status] || 'muted'}>{player.status}</Badge>
              <span className="badge-muted">{player.sport}</span>
              {player.position ? <span className="badge-muted">{player.position}</span> : null}
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Info label="Country" value={player.country} />
              <Info label="Age" value={player.age} />
              <Info label="Jersey" value={player.jerseyNumber != null ? `#${player.jerseyNumber}` : '—'} />
              <Info label="Previous team" value={player.previousTeam} />
              <Info label="Base price" value={formatCurrency(player.basePrice)} />
              <Info
                label="Sold price"
                value={player.status === 'sold' && player.soldPrice ? formatCurrency(player.soldPrice) : '—'}
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Current team</p>
              {player.team ? (
                <Link to={`/teams/${player.team._id}`} className="mt-1.5 flex items-center gap-2">
                  <TeamLogo team={player.team} size={30} />
                  <span className="text-sm font-semibold text-white">{player.team.name}</span>
                </Link>
              ) : (
                <p className="mt-1 text-sm text-slate-500">Free agent</p>
              )}
            </div>

            {player.bio ? <p className="text-sm text-slate-300">{player.bio}</p> : null}
          </div>
        </div>
      </Panel>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Users} label="Matches" value={matches} hint="Played" delay={0} />
        <StatCard icon={Trophy} label="Wins" value={wins} tone="green" delay={60} />
        <StatCard icon={Ban} label="Losses" value={losses} tone="red" delay={120} />
        <StatCard icon={TrendingUp} label="Win rate" value={`${winRate}%`} tone="cyan" hint={`from ${matches} matches`} delay={180} />
        <StatCard icon={Award} label="Points" value={stats.points ?? 0} delay={240} />
        <StatCard icon={Star} label="Rating" value={(stats.rating ?? 0).toFixed(1)} tone="amber" hint="out of 10" delay={300} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader title="Statistical profile" subtitle="Normalised strengths across key metrics" />
          {radarMax > 0 ? (
            <div className="h-[300px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="rgba(255,255,255,0.12)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} stroke="rgba(255,255,255,0.1)" />
                  <Radar name="Profile" dataKey="value" stroke="#2563eb" fill="#2563eb" fillOpacity={0.4} />
                  <Tooltip content={<ChartTooltip />} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No statistics yet" message="A statistical profile appears once this player has recorded data." />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Win / loss" subtitle="Match outcomes split" />
          {pieData.length ? (
            <div className="h-[300px] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="55%"
                    outerRadius="82%"
                    paddingAngle={3}
                    stroke="rgba(5,8,15,0.8)"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={PIE_COLORS[entry.name] || '#2563eb'} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No match results" message="Win / loss data is not available yet." />
          )}
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Recent team scores"
          subtitle={`Player's team score across the last ${recent.length || 0} matches`}
          actions={<Badge tone="muted">{recent.length}</Badge>}
        />
        {barHasData ? (
          <div className="h-[280px] p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="score" name="Team score" fill="#22d3ee" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState title="No recent matches" message="Match scores will appear here once this player's team plays." />
        )}
      </Panel>

      {/* Sport-aware breakdown */}
      <Panel>
        <PanelHeader title="Performance breakdown" subtitle={`Key ${player.sport} statistics`} />
        <div className="grid grid-cols-2 gap-3 p-5 lg:grid-cols-4">
          {sportItems.map((item) => (
            <MiniStat key={item.label} label={item.label} value={item.value} tone="text-accent-soft" />
          ))}
        </div>
        <div className="divider" />
        <div className="grid grid-cols-2 gap-3 p-5 lg:grid-cols-4">
          {genericItems.map((item) => (
            <MiniStat key={item.label} label={item.label} value={item.value} />
          ))}
        </div>
      </Panel>

      {/* History */}
      <Panel>
        <PanelHeader title="Performance history" subtitle="Completed matches involving this player's team" />
        {history.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Tournament</th>
                  <th>Opponent</th>
                  <th>Date</th>
                  <th>Result</th>
                  <th className="text-center">Score</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, index) => (
                  <tr key={h.matchId || index}>
                    <td>
                      <p className="text-sm font-semibold text-white">{h.tournament || 'Friendly'}</p>
                      <p className="text-xs text-slate-500">{h.matchCode || '—'}</p>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <TeamLogo team={h.opponent} size={26} />
                        <span className="text-xs text-slate-300">{h.opponent?.shortName || h.opponent?.name || '—'}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-300">{formatDate(h.date)}</td>
                    <td>
                      <Badge tone={h.result === 'Won' ? 'completed' : h.result === 'Lost' ? 'muted' : 'warn'}>
                        {h.result}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap text-center font-semibold text-white">
                      {shortScore(h.sport, h.scoreFor)} – {shortScore(h.sport, h.scoreAgainst)}
                    </td>
                    <td className="max-w-[240px] text-xs text-slate-400">{h.summary || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No match history" message="This player has no completed matches on record yet." />
        )}
      </Panel>

      <PlayerEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        player={player}
        onSaved={() => load({ silent: true })}
      />
    </div>
  );
}
