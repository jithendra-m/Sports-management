import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Check, Pencil, Plus, RotateCcw, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiDelete, apiPatch, apiPost, apiPut } from '../lib/api';
import { useApi, useDebounced } from '../hooks/useApi';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { PLAYER_STATUSES, POSITIONS_BY_SPORT, SPORTS } from '../lib/constants';
import { formatCurrency } from '../lib/format';
import {
  Badge,
  CardSkeletonGrid,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Pagination,
  Panel,
  PlayerAvatar,
  SearchInput,
  SectionHeader,
  Select,
  Spinner,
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

const SORT_OPTIONS = [
  { value: 'rating', label: 'Rating (high → low)', sort: 'stats.rating', order: 'desc' },
  { value: 'points', label: 'Points (high → low)', sort: 'stats.points', order: 'desc' },
  { value: 'basePrice', label: 'Base price (high → low)', sort: 'basePrice', order: 'desc' },
  { value: 'name', label: 'Name (A → Z)', sort: 'name', order: 'asc' },
  { value: 'newest', label: 'Newest first', sort: 'createdAt', order: 'desc' },
];

// Player registration page (Flask service, mounted at /ipl/* in vercel.json).
const PLAYER_REGISTRATION_URL =
  import.meta.env.VITE_PLAYER_REGISTRATION_URL || '/ipl/register';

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
});

function formFromPlayer(player) {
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
  };
}

/* --------------------------- Create / edit modal --------------------------- */
function PlayerFormModal({ open, onClose, player, onSaved }) {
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
    if (form.jerseyNumber !== '' && Number(form.jerseyNumber) < 0) next.jerseyNumber = 'Jersey number cannot be negative';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    setSaving(true);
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
      };
      if (player?._id) {
        await apiPut(`/players/${player._id}`, payload);
        toast.success('Player updated');
      } else {
        await apiPost('/players', payload);
        toast.success('Player created');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={player?._id ? 'Edit player' : 'Add player'}
      subtitle={player?._id ? `Updating ${player.name}` : 'Register a new player into the league'}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit} disabled={saving}>
            {saving ? <Spinner size={15} /> : null}
            {player?._id ? 'Save changes' : 'Create player'}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required error={errors.name}>
          <Input value={form.name} onChange={set('name')} placeholder="Player name" />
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
          <Input value={form.country} onChange={set('country')} placeholder="India" />
        </Field>
        <Field label="Previous team">
          <Input value={form.previousTeam} onChange={set('previousTeam')} placeholder="Unattached" />
        </Field>
        <Field label="Base price (₹)" error={errors.basePrice} hint="Minimum bid amount">
          <Input type="number" min="0" value={form.basePrice} onChange={set('basePrice')} />
        </Field>
        <Field label="Jersey number" error={errors.jerseyNumber}>
          <Input type="number" min="0" value={form.jerseyNumber} onChange={set('jerseyNumber')} />
        </Field>
        <Field label="Photo URL" className="sm:col-span-2">
          <Input value={form.photo} onChange={set('photo')} placeholder="https://…" />
        </Field>
        <Field label="Bio" className="sm:col-span-2">
          <Textarea rows={3} value={form.bio} onChange={set('bio')} placeholder="Short player biography" />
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
    </Modal>
  );
}

/* ------------------------------ Assign modal ------------------------------ */
function AssignModal({ open, onClose, player, teams, onSaved }) {
  const toast = useToast();
  const [teamId, setTeamId] = useState('');
  const [soldPrice, setSoldPrice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTeamId('');
    setSoldPrice(player?.basePrice != null ? String(player.basePrice) : '');
    setError('');
  }, [open, player]);

  const submit = async () => {
    if (!teamId) {
      setError('Select a team to assign this player to');
      return;
    }
    if (soldPrice !== '' && Number(soldPrice) < 0) {
      setError('Sold price cannot be negative');
      return;
    }
    setSaving(true);
    try {
      await apiPost(`/players/${player._id}/assign`, { teamId, soldPrice: Number(soldPrice) || 0 });
      toast.success(`${player.name} assigned to team`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign to team"
      subtitle={player ? `Assign ${player.name} to a franchise` : ''}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit} disabled={saving}>
            {saving ? <Spinner size={15} /> : null}
            Assign player
          </button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Team" required>
          <Select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">Select team…</option>
            {teams.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
                {t.sport ? ` — ${t.sport}` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sold price (₹)" hint={`Base price ${formatCurrency(player?.basePrice)}`}>
          <Input type="number" min="0" value={soldPrice} onChange={(e) => setSoldPrice(e.target.value)} />
        </Field>
        {error ? <p className="text-xs font-medium text-red-300">{error}</p> : null}
      </div>
    </Modal>
  );
}

/* -------------------------------- Page ------------------------------------ */
export default function Players() {
  const { canManage, isAdmin } = useAuth();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 400);
  const [sport, setSport] = useState('');
  const [status, setStatus] = useState('');
  const [country, setCountry] = useState('');
  const [sortKey, setSortKey] = useState('newest');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const activeSort = SORT_OPTIONS.find((o) => o.value === sortKey) || SORT_OPTIONS[4];

  const params = {
    search: debouncedSearch || undefined,
    sport: sport || undefined,
    status: status || undefined,
    country: country || undefined,
    page,
    limit: 12,
    sort: activeSort.sort,
    order: activeSort.order,
  };

  const { data, loading, error, refetch } = useApi('/players', { params });
  const { data: meta } = useApi('/players/meta/filters');
  const { data: teamData } = useApi('/teams', { skip: !canManage });

  const players = data?.players || [];
  const total = data?.total ?? 0;
  const sports = meta?.sports?.length ? meta.sports : SPORTS;
  const countries = meta?.countries || [];
  const teams = teamData?.teams || [];

  // Any filter change jumps back to the first page.
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sport, status, country, sortKey]);

  // Silently refresh whenever a player is created / updated / sold anywhere.
  useSocketEvent(SOCKET_EVENTS.PLAYER_UPDATE, () => refetch({ silent: true }));

  const resetFilters = () => {
    setSearch('');
    setSport('');
    setStatus('');
    setCountry('');
    setSortKey('newest');
    setPage(1);
  };

  const changeStatus = async (player, nextStatus, label) => {
    setBusyId(player._id);
    try {
      await apiPatch(`/players/${player._id}/status`, { status: nextStatus });
      toast.success(label);
      await refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await apiDelete(`/players/${deleteTarget._id}`);
      toast.success('Player deleted');
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Directory"
        title="Players"
        subtitle="Browse, filter and manage every registered player across all sports in the league."
        actions={
          <>
            {!canManage ? (
              <a href={PLAYER_REGISTRATION_URL} className="btn-success btn-sm" id="playerRegistrationBtn">
                <UserPlus size={14} /> Player Registration
              </a>
            ) : null}
            {canManage ? (
              <button
                className="btn-primary btn-sm"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={14} /> Add player
              </button>
            ) : null}
          </>
        }
      />

      {/* Toolbar */}
      <Panel>
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search name, ID, country…"
            className="sm:col-span-2"
          />
          <Select value={sport} onChange={(e) => setSport(e.target.value)}>
            <option value="">All sports</option>
            {sports.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {PLAYER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 px-4 py-3">
          <p className="text-xs text-slate-400">
            {loading ? 'Loading players…' : (
              <>
                Showing <span className="font-semibold text-white">{players.length}</span> of{' '}
                <span className="font-semibold text-white">{total}</span> players
              </>
            )}
          </p>
          <button className="btn-ghost btn-sm" onClick={resetFilters}>
            <RotateCcw size={13} /> Reset filters
          </button>
        </div>
      </Panel>

      {/* Grid */}
      {error ? (
        <Panel>
          <ErrorState error={error} onRetry={refetch} />
        </Panel>
      ) : loading ? (
        <CardSkeletonGrid count={8} />
      ) : players.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {players.map((p, index) => (
            <article
              key={p._id}
              className="panel panel-hover animate-fade-up flex flex-col overflow-hidden"
              style={{ animationDelay: `${Math.min(index, 11) * 40}ms` }}
            >
              <Link to={`/players/${p._id}`} className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <PlayerAvatar player={p} size={60} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-base font-bold uppercase tracking-wide text-white">
                      {p.name}
                    </h3>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {p.playerId || '—'}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="badge-muted">{p.sport}</span>
                      {p.position ? <span className="badge-muted">{p.position}</span> : null}
                    </div>
                  </div>
                  <Badge tone={PLAYER_STATUS_TONES[p.status] || 'muted'}>{p.status}</Badge>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="truncate">{p.country || '—'}</span>
                  <span>Age {p.age ?? '—'}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Base price</p>
                    <p className="mt-0.5 text-sm font-semibold text-white">{formatCurrency(p.basePrice)}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Sold price</p>
                    <p className="mt-0.5 text-sm font-semibold text-accent-soft">
                      {p.status === 'sold' && p.soldPrice ? formatCurrency(p.soldPrice) : '—'}
                    </p>
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/5 pt-3">
                  {p.team ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <TeamLogo team={p.team} size={26} />
                      <span className="truncate text-xs text-slate-300">{p.team.shortName || p.team.name}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">Free agent</span>
                  )}
                  <span className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{p.stats?.matches ?? 0} matches</span>
                    <Badge tone="upcoming">{(p.stats?.rating ?? 0).toFixed(1)}</Badge>
                  </span>
                </div>
              </Link>

              {canManage ? (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 bg-white/[0.02] px-3 py-2.5">
                  {p.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        className="btn-success btn-sm"
                        disabled={busyId === p._id}
                        onClick={() => changeStatus(p, 'available', `${p.name} approved`)}
                      >
                        <Check size={13} /> Approve
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        disabled={busyId === p._id}
                        onClick={() => changeStatus(p, 'rejected', `${p.name} rejected`)}
                      >
                        <Ban size={13} /> Reject
                      </button>
                    </>
                  ) : null}
                  {p.status === 'available' ? (
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setAssignTarget(p)}>
                      <UserPlus size={13} /> Assign
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => {
                      setEditing(p);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  {isAdmin ? (
                    <button
                      type="button"
                      className="btn-ghost btn-sm text-red-300"
                      onClick={() => setDeleteTarget(p)}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="No players found"
            message="Try adjusting your search or filters to find players."
            action={
              <button className="btn-ghost btn-sm" onClick={resetFilters}>
                <RotateCcw size={13} /> Clear filters
              </button>
            }
          />
        </Panel>
      )}

      {/* Pagination */}
      <Pagination page={data?.page || page} pages={data?.pages || 1} total={total} onPage={setPage} />

      {/* Modals */}
      <PlayerFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        player={editing}
        onSaved={refetch}
      />
      <AssignModal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        player={assignTarget}
        teams={teams}
        onSaved={refetch}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete player"
        message={deleteTarget ? `Delete ${deleteTarget.name}? This action cannot be undone.` : ''}
        confirmLabel="Delete"
      />
    </div>
  );
}
