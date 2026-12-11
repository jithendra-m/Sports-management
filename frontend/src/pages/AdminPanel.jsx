import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Gavel,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { apiDelete, apiPatch, apiPost, apiPut } from '../lib/api';
import { useApi } from '../hooks/useApi';
import { ROLE_LABELS, SPORTS } from '../lib/constants';
import { formatCurrency, formatDate, formatDateTime, shortScore } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Badge,
  ConfirmDialog,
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
  StatCard,
  Tabs,
  TeamLogo,
  Textarea,
} from '../components/ui';

const FORMATS = ['League', 'Knockout', 'Round Robin', 'Group Stage', 'Group + Knockout'];
const TOURNAMENT_STATUSES = ['upcoming', 'ongoing', 'completed'];
const TOURNAMENT_FORM = {
  name: '',
  sport: 'Cricket',
  organizer: '',
  format: 'League',
  venue: '',
  startDate: '',
  endDate: '',
  prizePool: '',
  status: 'upcoming',
  description: '',
};

/* ------------------------------- Overview ------------------------------- */
function OverviewSection() {
  const { data, loading, error, refetch } = useApi('/dashboard/summary');

  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (loading) {
    return (
      <Panel>
        <LoadingBlock label="Loading overview…" rows={4} />
      </Panel>
    );
  }

  const stats = data?.stats || {};
  const activeAuction = data?.activeAuction;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={Users} label="Players" value={stats.totalPlayers ?? '—'} hint={`${stats.pendingPlayers ?? 0} awaiting approval`} delay={0} />
        <StatCard icon={Trophy} label="Teams" value={stats.totalTeams ?? '—'} hint="Franchises & clubs" tone="cyan" delay={60} />
        <StatCard icon={CalendarDays} label="Matches" value={stats.totalMatches ?? '—'} hint={`${stats.liveMatches ?? 0} live now`} tone="green" delay={120} />
        <StatCard icon={ShieldCheck} label="Tournaments" value={stats.totalTournaments ?? '—'} hint="Season events" tone="amber" delay={180} />
        <StatCard icon={Radio} label="Live Matches" value={stats.liveMatches ?? 0} hint={`${stats.upcomingMatches ?? 0} upcoming`} tone="red" delay={240} />
        <StatCard icon={UserCheck} label="Pending Approvals" value={stats.pendingPlayers ?? 0} hint="Player registrations" tone={stats.pendingPlayers ? 'amber' : 'brand'} delay={300} />
      </div>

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
                  <span className="badge-live">ON AIR</span>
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

            <Link to={`/auction/${activeAuction._id}`} className="btn-primary self-start lg:self-center">
              Enter auction room <ArrowUpRight size={15} />
            </Link>
          </div>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader
          title="Recent results"
          subtitle="Latest completed fixtures"
          actions={
            <Link to="/matches" className="btn-ghost btn-sm">
              All matches
            </Link>
          }
        />
        {data?.recentResults?.length ? (
          <div className="space-y-2 p-4">
            {data.recentResults.map((m) => (
              <Link
                key={m._id}
                to={`/matches/${m._id}`}
                className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-3 transition hover:border-brand/40 hover:bg-brand/5"
              >
                <TeamLogo team={m.teamA} size={30} />
                <span className="text-xs font-semibold text-slate-200">{m.teamA?.shortName}</span>
                <span className="text-[10px] font-bold uppercase text-slate-500">vs</span>
                <TeamLogo team={m.teamB} size={30} />
                <span className="text-xs font-semibold text-slate-200">{m.teamB?.shortName}</span>
                <span className="ml-auto text-xs font-semibold text-white">
                  {shortScore(m.sport, m.scoreA)} - {shortScore(m.sport, m.scoreB)}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="No recent results" message="Completed matches will be listed here." />
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------- Approvals ------------------------------ */
function ApprovalsSection() {
  const { data, loading, error, refetch } = useApi('/players', { params: { status: 'pending', limit: 100 } });
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const players = data?.players || [];

  const setStatus = async (player, status) => {
    setBusyId(player._id);
    try {
      await apiPatch(`/players/${player._id}/status`, { status });
      toast.success(`${player.name} ${status === 'available' ? 'approved' : 'rejected'}`);
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <Panel>
      <PanelHeader
        title="Player approvals"
        subtitle="Review newly registered players"
        actions={<Badge tone="warn">{players.length} pending</Badge>}
      />
      {loading ? (
        <LoadingBlock label="Loading pending players…" rows={4} />
      ) : players.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Player</th>
                <th>Sport</th>
                <th>Position</th>
                <th>Country</th>
                <th className="text-right">Base price</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => (
                <tr key={player._id}>
                  <td>
                    <Link to={`/players/${player._id}`} className="flex items-center gap-3">
                      <PlayerAvatar player={player} size={38} />
                      <span className="text-sm font-semibold text-white">{player.name}</span>
                    </Link>
                  </td>
                  <td className="text-xs text-slate-300">{player.sport}</td>
                  <td className="text-xs text-slate-300">{player.position || '—'}</td>
                  <td className="text-xs text-slate-300">{player.country || '—'}</td>
                  <td className="text-right text-xs font-semibold text-slate-200">{formatCurrency(player.basePrice)}</td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <button className="btn-success btn-sm" disabled={busyId === player._id} onClick={() => setStatus(player, 'available')}>
                        <CheckCircle2 size={13} /> Approve
                      </button>
                      <button className="btn-danger btn-sm" disabled={busyId === player._id} onClick={() => setStatus(player, 'rejected')}>
                        <XCircle size={13} /> Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No pending approvals" message="Every player registration has been reviewed." icon={UserCheck} />
      )}
    </Panel>
  );
}

/* ------------------------------ Tournaments ----------------------------- */
function TournamentsSection() {
  const { data, loading, error, refetch } = useApi('/tournaments');
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(TOURNAMENT_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const tournaments = data?.tournaments || [];

  const openCreate = () => {
    setEditing(null);
    setForm(TOURNAMENT_FORM);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      name: t.name || '',
      sport: t.sport || 'Cricket',
      organizer: t.organizer || '',
      format: t.format || 'League',
      venue: t.venue || '',
      startDate: t.startDate ? String(t.startDate).slice(0, 10) : '',
      endDate: t.endDate ? String(t.endDate).slice(0, 10) : '',
      prizePool: t.prizePool ?? '',
      status: t.status || 'upcoming',
      description: t.description || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.sport) errs.sport = 'Sport is required';
    if (form.startDate && form.endDate && new Date(form.endDate) < new Date(form.startDate)) {
      errs.endDate = 'End date must be on or after the start date';
    }
    return errs;
  };

  const save = async () => {
    const errs = validate();
    setFormErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      sport: form.sport,
      organizer: form.organizer,
      format: form.format,
      venue: form.venue,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      prizePool: form.prizePool === '' ? 0 : Number(form.prizePool),
      status: form.status,
      description: form.description,
    };
    try {
      if (editing) {
        await apiPut(`/tournaments/${editing._id}`, payload);
        toast.success('Tournament updated');
      } else {
        await apiPost('/tournaments', payload);
        toast.success('Tournament created');
      }
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      await apiDelete(`/tournaments/${confirmTarget._id}`);
      toast.success('Tournament deleted');
      setConfirmTarget(null);
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <Panel>
      <PanelHeader
        title="Tournaments"
        subtitle="Schedule and manage season events"
        actions={
          <button className="btn-primary btn-sm" onClick={openCreate}>
            <Plus size={14} /> Create tournament
          </button>
        }
      />
      {loading ? (
        <LoadingBlock label="Loading tournaments…" rows={4} />
      ) : tournaments.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Tournament</th>
                <th>Sport</th>
                <th>Organizer</th>
                <th>Format</th>
                <th>Venue</th>
                <th>Dates</th>
                <th className="text-right">Prize pool</th>
                <th className="text-center">Status</th>
                <th className="text-center">Matches</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tournaments.map((t) => (
                <tr key={t._id}>
                  <td className="font-semibold text-white">{t.name}</td>
                  <td className="text-xs text-slate-300">{t.sport}</td>
                  <td className="text-xs text-slate-300">{t.organizer || '—'}</td>
                  <td className="text-xs text-slate-300">{t.format || '—'}</td>
                  <td className="text-xs text-slate-300">{t.venue || '—'}</td>
                  <td className="whitespace-nowrap text-xs text-slate-300">
                    {formatDate(t.startDate)} → {formatDate(t.endDate)}
                  </td>
                  <td className="text-right text-xs font-semibold text-accent-soft">{formatCurrency(t.prizePool)}</td>
                  <td className="text-center">
                    <Badge tone={t.status}>{t.status}</Badge>
                  </td>
                  <td className="text-center text-xs text-slate-300">{t.matchCount ?? 0}</td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <button className="btn-ghost btn-sm" onClick={() => openEdit(t)}>
                        <Pencil size={13} /> Edit
                      </button>
                      <button className="btn-danger btn-sm" onClick={() => setConfirmTarget(t)}>
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No tournaments yet"
          message="Create the first tournament of the season."
          icon={Trophy}
          action={
            <button className="btn-primary btn-sm" onClick={openCreate}>
              <Plus size={14} /> Create tournament
            </button>
          }
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit tournament' : 'Create tournament'}
        subtitle="Fill in the tournament details below"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={formErrors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={setField('name')} placeholder="Premier Cricket League" />
          </Field>
          <Field label="Sport" required error={formErrors.sport}>
            <Select value={form.sport} onChange={setField('sport')}>
              {SPORTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Format">
            <Select value={form.format} onChange={setField('format')}>
              {FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Organizer">
            <Input value={form.organizer} onChange={setField('organizer')} placeholder="League board" />
          </Field>
          <Field label="Venue">
            <Input value={form.venue} onChange={setField('venue')} placeholder="National Stadium" />
          </Field>
          <Field label="Start date">
            <Input type="date" value={form.startDate} onChange={setField('startDate')} />
          </Field>
          <Field label="End date" error={formErrors.endDate}>
            <Input type="date" value={form.endDate} onChange={setField('endDate')} />
          </Field>
          <Field label="Prize pool (₹)">
            <Input type="number" min="0" value={form.prizePool} onChange={setField('prizePool')} placeholder="500000" />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={setField('status')}>
              {TOURNAMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={form.description} onChange={setField('description')} placeholder="Short description of the tournament" />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={remove}
        loading={deleting}
        title="Delete tournament"
        message={`Are you sure you want to delete "${confirmTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
      />
    </Panel>
  );
}

/* --------------------------- Teams & Players ---------------------------- */
function TeamsSection() {
  const { data, loading } = useApi('/players', { params: { status: 'pending', limit: 100 } });
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pending = data?.players?.length || 0;

  const recalculate = async () => {
    setBusy(true);
    try {
      await apiPost('/teams/recalculate-stats');
      toast.success('Standings recalculated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel className="panel-hover p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand/20 text-brand-glow ring-1 ring-brand/30">
            <Trophy size={20} />
          </span>
          <div className="flex-1">
            <h3 className="font-display text-lg font-bold uppercase text-white">Teams</h3>
            <p className="mt-1 text-sm text-slate-400">Browse squads, budgets and standings for every franchise.</p>
            <Link to="/teams" className="btn-ghost btn-sm mt-3">
              Manage teams <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </Panel>

      <Panel className="panel-hover p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent/20 text-accent-soft ring-1 ring-accent/30">
            <Users size={20} />
          </span>
          <div className="flex-1">
            <h3 className="font-display text-lg font-bold uppercase text-white">Players</h3>
            <p className="mt-1 text-sm text-slate-400">View registered players, approve registrations and track performance.</p>
            <Link to="/players" className="btn-ghost btn-sm mt-3">
              Manage players <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </Panel>

      <Panel className="lg:col-span-2">
        <PanelHeader title="Quick actions" subtitle="Maintenance helpers for the league" />
        <div className="flex flex-wrap items-center gap-3 p-5">
          <button className="btn-primary btn-sm" disabled={busy} onClick={recalculate}>
            <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Recalculate standings
          </button>
          <span className="inline-flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3.5 py-2 text-xs font-semibold text-amber-100">
            <AlertTriangle size={14} />
            {loading ? 'Checking pending approvals…' : `${pending} player${pending === 1 ? '' : 's'} pending review`}
          </span>
          {pending ? (
            <span className="text-xs text-slate-400">Head to the Approvals tab to action them.</span>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

/* --------------------------------- Users -------------------------------- */
function UsersSection({ isAdmin }) {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, refetch } = useApi('/auth/users', { skip: !isAdmin });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'player' });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const users = data?.users || [];

  if (!isAdmin) {
    return (
      <Panel>
        <EmptyState title="Admin access required" message="Only administrators can manage user accounts." icon={ShieldCheck} />
      </Panel>
    );
  }

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const openCreate = () => {
    setForm({ name: '', email: '', password: '', role: 'player' });
    setFormErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Enter a valid email address';
    if (form.password.length < 6) errs.password = 'Password must be at least 6 characters';
    return errs;
  };

  const createUser = async () => {
    const errs = validate();
    setFormErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await apiPost('/auth/register', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      toast.success('User created');
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      await apiDelete(`/auth/users/${confirmTarget._id}`);
      toast.success('User deleted');
      setConfirmTarget(null);
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Panel>
      <PanelHeader
        title="Users"
        subtitle="Manage who can access the control room"
        actions={
          <button className="btn-primary btn-sm" onClick={openCreate}>
            <Plus size={14} /> Create user
          </button>
        }
      />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : loading ? (
        <LoadingBlock label="Loading users…" rows={4} />
      ) : users.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th className="text-center">Status</th>
                <th>Created</th>
                <th>Last login</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="font-semibold text-white">
                    {u.name}
                    {u._id === user?._id ? <span className="ml-2 badge-upcoming">You</span> : null}
                  </td>
                  <td className="text-xs text-slate-300">{u.email}</td>
                  <td>
                    <Badge tone={u.role === 'admin' ? 'upcoming' : 'muted'}>{ROLE_LABELS[u.role] || u.role}</Badge>
                  </td>
                  <td className="text-center">
                    {u.active ? <Badge tone="completed">Active</Badge> : <Badge tone="muted">Inactive</Badge>}
                  </td>
                  <td className="text-xs text-slate-400">{formatDate(u.createdAt)}</td>
                  <td className="text-xs text-slate-400">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : '—'}</td>
                  <td>
                    <div className="flex justify-end">
                      <button
                        className="btn-danger btn-sm"
                        disabled={u._id === user?._id}
                        onClick={() => setConfirmTarget(u)}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No users found" message="Create the first user account." icon={Users} />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create user"
        subtitle="Registration is restricted to administrators"
        size="sm"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button className="btn-primary" onClick={createUser} disabled={saving}>
              {saving ? 'Creating…' : 'Create user'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" required error={formErrors.name}>
            <Input value={form.name} onChange={setField('name')} placeholder="Jane Doe" />
          </Field>
          <Field label="Email" required error={formErrors.email}>
            <Input type="email" value={form.email} onChange={setField('email')} placeholder="jane@sports.io" />
          </Field>
          <Field label="Password" required error={formErrors.password} hint="At least 6 characters">
            <Input type="password" value={form.password} onChange={setField('password')} placeholder="••••••" />
          </Field>
          <Field label="Role" required>
            <Select value={form.role} onChange={setField('role')}>
              <option value="admin">{ROLE_LABELS.admin}</option>
              <option value="manager">{ROLE_LABELS.manager}</option>
              <option value="player">{ROLE_LABELS.player}</option>
            </Select>
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={remove}
        loading={deleting}
        title="Delete user"
        message={`Are you sure you want to delete "${confirmTarget?.name}"? They will lose access immediately.`}
        confirmLabel="Delete"
      />
    </Panel>
  );
}

/* -------------------------------- Reports ------------------------------- */
function ReportsSection({ enabled }) {
  const { data, loading, error, refetch } = useApi('/dashboard/reports', { skip: !enabled });

  if (!enabled) {
    return (
      <Panel>
        <EmptyState title="Admin access required" message="Reports are available to administrators and managers only." icon={ShieldCheck} />
      </Panel>
    );
  }
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (loading) {
    return (
      <Panel>
        <LoadingBlock label="Loading reports…" rows={4} />
      </Panel>
    );
  }

  const spendByTeam = data?.spendByTeam || [];
  const mostExpensive = data?.mostExpensive || [];
  const chartData = spendByTeam.map((t) => ({
    name: t.shortName || t.name,
    spent: t.spent || 0,
    remaining: t.purseRemaining || 0,
    color: t.color,
  }));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard icon={TrendingUp} label="Total auction spend" value={formatCurrency(data?.totalAuctionSpend)} hint="Across all franchises" />
        <StatCard icon={Users} label="Teams spending" value={spendByTeam.length} hint="Active in the auction" tone="cyan" delay={60} />
      </div>

      <Panel>
        <PanelHeader title="Spend vs purse remaining" subtitle="Budget utilisation per team" />
        {chartData.length ? (
          <div className="h-[320px] p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) => formatCurrency(value)}
                  contentStyle={{ background: '#0d1628', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: '#fff', fontWeight: 600 }}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                <Bar dataKey="spent" name="Spent" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color || '#2563eb'} />
                  ))}
                </Bar>
                <Bar dataKey="remaining" name="Purse remaining" fill="#64748b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState title="No auction spend" message="Team spending appears once the auction is underway." />
        )}
      </Panel>

      <Panel>
        <PanelHeader title="Most expensive signings" subtitle="Highest auction purchases" actions={<Trophy size={15} className="text-slate-500" />} />
        {mostExpensive.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Player</th>
                  <th>Team</th>
                  <th className="text-right">Sold price</th>
                </tr>
              </thead>
              <tbody>
                {mostExpensive.map((player, index) => (
                  <tr key={player._id}>
                    <td className="w-10 text-slate-500">{index + 1}</td>
                    <td>
                      <Link to={`/players/${player._id}`} className="flex items-center gap-3">
                        <PlayerAvatar player={player} size={38} />
                        <span>
                          <span className="block text-sm font-semibold text-white">{player.name}</span>
                          <span className="block text-xs text-slate-400">
                            {player.position} · {player.sport}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td>
                      {player.team ? (
                        <span className="flex items-center gap-2">
                          <TeamLogo team={player.team} size={26} />
                          <span className="text-xs text-slate-300">{player.team.shortName || player.team.name}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                    <td className="text-right font-semibold text-accent-soft">{formatCurrency(player.soldPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No signings yet" message="Sold players will be ranked here by price." icon={Gavel} />
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------- AdminPanel ----------------------------- */
export default function AdminPanel() {
  const { isAdmin, canManage } = useAuth();
  const [tab, setTab] = useState('overview');

  const tabs = useMemo(() => {
    const items = [
      { value: 'overview', label: 'Overview' },
      { value: 'approvals', label: 'Approvals' },
      { value: 'tournaments', label: 'Tournaments' },
      { value: 'teams', label: 'Teams & Players' },
    ];
    if (isAdmin) items.push({ value: 'users', label: 'Users' });
    items.push({ value: 'reports', label: 'Reports' });
    return items;
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin && tab === 'users') setTab('overview');
  }, [isAdmin, tab]);

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Control room"
        title="Admin Panel"
        subtitle="Approve registrations, schedule tournaments, manage users and review league reports."
        actions={<Badge tone={isAdmin ? 'upcoming' : 'muted'}>{isAdmin ? 'Administrator' : 'Limited access'}</Badge>}
      />

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {!isAdmin ? (
        <div className="flex items-start gap-3 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-amber-100">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p>Some actions (managing users and deleting records) require administrator rights. You are signed in with limited permissions.</p>
        </div>
      ) : null}

      {tab === 'overview' ? <OverviewSection /> : null}
      {tab === 'approvals' ? <ApprovalsSection /> : null}
      {tab === 'tournaments' ? <TournamentsSection /> : null}
      {tab === 'teams' ? <TeamsSection /> : null}
      {tab === 'users' && isAdmin ? <UsersSection isAdmin={isAdmin} /> : null}
      {tab === 'reports' ? <ReportsSection enabled={isAdmin || canManage} /> : null}
    </div>
  );
}
