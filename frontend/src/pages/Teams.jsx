import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Crown,
  MapPin,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  Trophy,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut } from '../lib/api';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounced } from '../hooks/useApi';
import { formatCurrency } from '../lib/format';
import { SPORTS } from '../lib/constants';
import {
  Badge,
  CardSkeletonGrid,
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
  ProgressBar,
  SearchInput,
  SectionHeader,
  Select,
  StatCard,
  TeamLogo,
} from '../components/ui';

const EMPTY_FORM = {
  name: '',
  shortName: '',
  sport: '',
  city: '',
  coach: '',
  owner: '',
  foundedYear: '',
  budget: '',
  color: '#2563eb',
};

const rankClass = (index) => {
  if (index === 0) return 'text-amber-300';
  if (index === 1) return 'text-slate-300';
  if (index === 2) return 'text-amber-600';
  return 'text-slate-500';
};

export default function Teams() {
  const { canManage, isAdmin } = useAuth();
  const toast = useToast();

  const [sport, setSport] = useState('');
  const [search, setSearch] = useState('');
  const searchTerm = useDebounced(search, 350);

  const [teams, setTeams] = useState([]);
  const [standings, setStandings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const params = useMemo(() => {
    const next = {};
    if (sport) next.sport = sport;
    if (searchTerm.trim()) next.search = searchTerm.trim();
    return next;
  }, [sport, searchTerm]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [teamData, standingsData] = await Promise.all([
        apiGet('/teams', params),
        apiGet('/teams/standings', sport ? { sport } : undefined),
      ]);
      setTeams(teamData.teams || []);
      setStandings(standingsData.standings || []);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [params, sport]);

  useEffect(() => {
    load();
  }, [load]);

  useSocketEvent(SOCKET_EVENTS.TEAM_UPDATE, () => load());

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (team) => {
    setEditing(team);
    setForm({
      name: team.name || '',
      shortName: team.shortName || '',
      sport: team.sport || '',
      city: team.city || '',
      coach: team.coach || '',
      owner: team.owner || '',
      foundedYear: team.foundedYear ?? '',
      budget: team.budget ?? '',
      color: team.color || '#2563eb',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Team name is required';
    if (form.shortName.trim().length > 5) errs.shortName = 'Short name must be 5 characters or fewer';
    if (!form.sport) errs.sport = 'Select a sport';
    if (form.foundedYear !== '' && (Number(form.foundedYear) < 1800 || Number(form.foundedYear) > 2100)) {
      errs.foundedYear = 'Enter a valid year';
    }
    if (form.budget !== '' && Number(form.budget) < 0) errs.budget = 'Budget cannot be negative';
    return errs;
  };

  const submitForm = async (event) => {
    event.preventDefault();
    const errs = validate();
    setFormErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        shortName: form.shortName.trim().toUpperCase(),
        sport: form.sport,
        city: form.city.trim(),
        coach: form.coach.trim(),
        owner: form.owner.trim(),
        foundedYear: form.foundedYear === '' ? undefined : Number(form.foundedYear),
        budget: form.budget === '' ? undefined : Number(form.budget),
        color: form.color,
      };
      if (editing) {
        await apiPut(`/teams/${editing._id}`, payload);
        toast.success('Team updated');
      } else {
        await apiPost('/teams', payload);
        toast.success('Team created');
      }
      setFormOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await apiDelete(`/teams/${deleteTarget._id}`);
      toast.success('Team deleted');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const recalculate = async () => {
    setRecalculating(true);
    try {
      const res = await apiPost('/teams/recalculate-stats', {});
      toast.success(`Standings recalculated from ${res.matches} completed matches`);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRecalculating(false);
    }
  };

  const totalPlayers = teams.reduce((sum, t) => sum + (t.players?.length || 0), 0);
  const combinedPurse = teams.reduce((sum, t) => sum + (t.purseRemaining || 0), 0);
  const leader = standings[0] || null;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Franchises"
        title="Teams"
        subtitle="Squads, purses and the league points table across every sport."
        actions={
          canManage ? (
            <>
              <button className="btn-ghost btn-sm" onClick={recalculate} disabled={recalculating}>
                <RotateCw size={14} className={recalculating ? 'animate-spin' : ''} /> Recalculate standings
              </button>
              <button className="btn-primary btn-sm" onClick={openCreate}>
                <Plus size={14} /> New team
              </button>
            </>
          ) : null
        }
      />

      {/* Summary strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Trophy} label="Total teams" value={teams.length} hint="Franchises & clubs" delay={0} />
        <StatCard icon={Users} label="Players signed" value={totalPlayers} hint="Across all rosters" tone="cyan" delay={60} />
        <StatCard
          icon={Crown}
          label="Leading team"
          value={leader?.shortName || leader?.name || '—'}
          hint={leader ? `${leader.points} points` : 'No standings yet'}
          tone="amber"
          delay={120}
        />
        <StatCard
          icon={Wallet}
          label="Combined purse"
          value={formatCurrency(combinedPurse)}
          hint="Remaining across teams"
          tone="green"
          delay={180}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select value={sport} onChange={(e) => setSport(e.target.value)} className="sm:w-56">
          <option value="">All sports</option>
          {SPORTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <SearchInput value={search} onChange={setSearch} placeholder="Search teams by name…" className="sm:max-w-sm" />
      </div>

      {/* Team cards */}
      {loading ? (
        <CardSkeletonGrid count={8} />
      ) : error ? (
        <Panel>
          <ErrorState error={error} onRetry={load} />
        </Panel>
      ) : teams.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {teams.map((team, index) => (
            <div
              key={team._id}
              className="panel panel-hover animate-fade-up flex flex-col p-5"
              style={{ animationDelay: `${index * 40}ms` }}
            >
              <Link to={`/teams/${team._id}`} className="block flex-1">
                <div className="flex items-start gap-3">
                  <TeamLogo team={team} size={52} />
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-lg font-bold uppercase tracking-wide text-white">
                      {team.name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {team.shortName || '—'} · {team.sport}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-400">
                  {team.city ? (
                    <p className="flex items-center gap-1.5">
                      <MapPin size={13} /> {team.city}
                    </p>
                  ) : null}
                  {team.coach ? (
                    <p className="flex items-center gap-1.5">
                      <UserCog size={13} /> Coach {team.coach}
                    </p>
                  ) : null}
                  {team.captain ? (
                    <div className="flex items-center gap-1.5">
                      <PlayerAvatar player={team.captain} size={20} />
                      <span className="truncate">Captain {team.captain.name}</span>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Players</p>
                    <p className="text-sm font-semibold text-white">{team.players?.length ?? 0}</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Pts</p>
                    <p className="text-sm font-semibold text-white">{team.stats?.points ?? 0}</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">W-L-D</p>
                    <p className="text-sm font-semibold text-white">
                      {team.stats?.won ?? 0}-{team.stats?.lost ?? 0}-{team.stats?.drawn ?? 0}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Purse left</span>
                    <span className="font-semibold text-white">
                      {formatCurrency(team.purseRemaining)} / {formatCurrency(team.budget)}
                    </span>
                  </div>
                  <ProgressBar
                    value={team.purseRemaining}
                    max={team.budget || 1}
                    tone={(team.purseRemaining || 0) > (team.budget || 1) * 0.35 ? 'green' : 'amber'}
                  />
                </div>
              </Link>

              <div className="mt-4 flex items-center justify-between gap-2">
                <Badge tone="upcoming">{team.sport}</Badge>
                {canManage ? (
                  <div className="flex gap-1.5">
                    <button
                      className="btn-ghost btn-sm"
                      onClick={() => openEdit(team)}
                      aria-label={`Edit ${team.name}`}
                    >
                      <Pencil size={13} />
                    </button>
                    {isAdmin ? (
                      <button
                        className="btn-ghost btn-sm text-red-300 hover:border-danger/40 hover:bg-danger/10"
                        onClick={() => setDeleteTarget(team)}
                        aria-label={`Delete ${team.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="No teams found"
            message={sport || searchTerm ? 'Try a different sport or search term.' : 'Create the first franchise to get started.'}
            icon={Users}
            action={
              canManage && !sport && !searchTerm ? (
                <button className="btn-primary btn-sm" onClick={openCreate}>
                  <Plus size={14} /> New team
                </button>
              ) : null
            }
          />
        </Panel>
      )}

      {/* Points table */}
      <Panel>
        <PanelHeader
          title="Points table"
          subtitle="Ranked by points, then net run rate"
          actions={<Badge tone="muted">{standings.length} teams</Badge>}
        />
        {loading ? (
          <LoadingBlock label="Loading standings…" rows={4} />
        ) : standings.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-16">Rank</th>
                  <th>Team</th>
                  <th className="text-center">P</th>
                  <th className="text-center">W</th>
                  <th className="text-center">L</th>
                  <th className="text-center">D</th>
                  <th className="text-center">Pts</th>
                  <th className="text-right">NRR</th>
                  <th className="text-right">Win%</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row, index) => (
                  <tr key={row._id}>
                    <td>
                      <span className={`font-display text-lg font-bold ${rankClass(index)}`}>{index + 1}</span>
                    </td>
                    <td>
                      <Link to={`/teams/${row._id}`} className="flex items-center gap-3">
                        <TeamLogo team={row} size={34} />
                        <span>
                          <span className="block text-sm font-semibold text-white">{row.name}</span>
                          <span className="block text-xs text-slate-400">
                            {row.shortName || row.sport} · {row.playerCount} players
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="text-center">{row.played}</td>
                    <td className="text-center text-green-300">{row.won}</td>
                    <td className="text-center text-red-300">{row.lost}</td>
                    <td className="text-center">{row.drawn}</td>
                    <td className="text-center font-semibold text-white">{row.points}</td>
                    <td className="text-right text-slate-300">{Number(row.nrr || 0).toFixed(3)}</td>
                    <td className="text-right">
                      <Badge tone={row.winRate >= 50 ? 'completed' : 'muted'}>{row.winRate}%</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No standings yet" message="Standings appear once teams and completed matches exist." />
        )}
      </Panel>

      {/* Create / edit modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit team' : 'New team'}
        subtitle={editing ? `Update ${editing.name}` : 'Register a new franchise'}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button className="btn-primary" onClick={submitForm} disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create team'}
            </button>
          </>
        }
      >
        <form onSubmit={submitForm} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Team name" required error={formErrors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="Mumbai Mavericks" />
          </Field>
          <Field label="Short name" error={formErrors.shortName} hint="Up to 5 characters">
            <Input
              value={form.shortName}
              onChange={(e) => setField('shortName', e.target.value.toUpperCase())}
              maxLength={5}
              placeholder="MUM"
            />
          </Field>
          <Field label="Sport" required error={formErrors.sport}>
            <Select value={form.sport} onChange={(e) => setField('sport', e.target.value)}>
              <option value="">Select sport…</option>
              {SPORTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="City">
            <Input value={form.city} onChange={(e) => setField('city', e.target.value)} placeholder="Mumbai" />
          </Field>
          <Field label="Coach">
            <Input value={form.coach} onChange={(e) => setField('coach', e.target.value)} placeholder="Head coach" />
          </Field>
          <Field label="Owner">
            <Input value={form.owner} onChange={(e) => setField('owner', e.target.value)} placeholder="Franchise owner" />
          </Field>
          <Field label="Founded year" error={formErrors.foundedYear}>
            <Input
              type="number"
              value={form.foundedYear}
              onChange={(e) => setField('foundedYear', e.target.value)}
              placeholder="2015"
            />
          </Field>
          <Field label="Budget (₹)" error={formErrors.budget}>
            <Input
              type="number"
              value={form.budget}
              onChange={(e) => setField('budget', e.target.value)}
              placeholder="10000000"
            />
          </Field>
          <Field label="Team colour">
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.color}
                onChange={(e) => setField('color', e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-lg border border-white/10 bg-navy-900/80 p-1"
                aria-label="Team colour"
              />
              <span className="text-xs font-medium text-slate-400">{form.color}</span>
            </div>
          </Field>
        </form>
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete team"
        confirmLabel="Delete team"
        message={deleteTarget ? `Delete ${deleteTarget.name}? Players will be released back to the pool.` : ''}
      />
    </div>
  );
}
