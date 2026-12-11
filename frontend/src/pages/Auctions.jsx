import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  Gavel,
  Plus,
  Timer,
  Trash2,
  Users,
} from 'lucide-react';
import { apiDelete, apiGet, apiPost } from '../lib/api';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, statusTone } from '../lib/format';
import { SPORTS } from '../lib/constants';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LiveDot,
  LoadingBlock,
  Modal,
  Panel,
  PlayerAvatar,
  ProgressBar,
  SectionHeader,
  Select,
  Tabs,
  TeamLogo,
} from '../components/ui';

const STATUS_TABS = [
  { label: 'All', value: 'all' },
  { label: 'Live', value: 'live' },
  { label: 'Scheduled', value: 'scheduled' },
  { label: 'Completed', value: 'completed' },
];

const BID_INCREMENTS = [50000, 100000, 200000, 500000];

const EMPTY_FORM = { name: '', sport: '', tournament: '', bidIncrement: '100000', timerSeconds: 30 };

export default function Auctions() {
  const navigate = useNavigate();
  const { canManage, isAdmin } = useAuth();
  const toast = useToast();

  const [status, setStatus] = useState('all');
  const [sport, setSport] = useState('');

  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tournaments, setTournaments] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [selectedTeams, setSelectedTeams] = useState([]);
  const [selectedPlayers, setSelectedPlayers] = useState([]);
  const [allTeams, setAllTeams] = useState([]);
  const [availablePlayers, setAvailablePlayers] = useState([]);
  const [refLoading, setRefLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const params = {};
        if (status !== 'all') params.status = status;
        if (sport) params.sport = sport;
        const data = await apiGet('/auctions', params);
        setAuctions(data.auctions || []);
        setError(null);
      } catch (err) {
        setError(err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [status, sport]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    apiGet('/tournaments')
      .then((data) => setTournaments(data.tournaments || []))
      .catch(() => {});
  }, []);

  // Keep live progress fresh without tearing down the whole list.
  useSocketEvent(SOCKET_EVENTS.AUCTION_UPDATE, () => load({ silent: true }));

  const tournamentMap = useMemo(() => {
    const map = {};
    tournaments.forEach((t) => {
      map[String(t._id)] = t.name;
    });
    return map;
  }, [tournaments]);

  const tournamentName = (auction) => {
    if (auction.tournament && typeof auction.tournament === 'object') return auction.tournament.name;
    return tournamentMap[String(auction.tournament)] || null;
  };

  const queueStats = (auction) => {
    const queue = auction.queue || [];
    const total = queue.length;
    const sold = queue.filter((q) => q.status === 'sold').length;
    const unsold = queue.filter((q) => q.status === 'unsold').length;
    return { total, sold, unsold, done: sold + unsold };
  };

  const filteredTeams = useMemo(
    () => allTeams.filter((t) => !form.sport || t.sport === form.sport),
    [allTeams, form.sport]
  );
  const filteredPlayers = useMemo(
    () => availablePlayers.filter((p) => !form.sport || p.sport === form.sport),
    [availablePlayers, form.sport]
  );

  const openCreate = async () => {
    setForm(EMPTY_FORM);
    setSelectedTeams([]);
    setSelectedPlayers([]);
    setFormErrors({});
    setFormOpen(true);
    setRefLoading(true);
    try {
      const [teamData, playerData] = await Promise.all([
        apiGet('/teams'),
        apiGet('/players', { limit: 100, status: 'available' }),
      ]);
      setAllTeams(teamData.teams || []);
      setAvailablePlayers(playerData.players || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRefLoading(false);
    }
  };

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const changeSport = (value) => {
    setForm((prev) => ({ ...prev, sport: value, tournament: '' }));
    setSelectedTeams([]);
    setSelectedPlayers([]);
  };

  const toggleTeam = (id) =>
    setSelectedTeams((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const togglePlayer = (id) =>
    setSelectedPlayers((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));

  const submitForm = async () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Auction name is required';
    if (!form.sport) errs.sport = 'Select a sport';
    if (!selectedTeams.length) errs.participants = 'Select at least one participant';
    const secs = Number(form.timerSeconds);
    if (!Number.isFinite(secs) || secs < 15 || secs > 120) errs.timerSeconds = 'Timer must be between 15 and 120 seconds';
    setFormErrors(errs);
    if (Object.keys(errs).length) return;

    setCreating(true);
    try {
      const data = await apiPost('/auctions', {
        name: form.name.trim(),
        sport: form.sport,
        tournament: form.tournament || null,
        participants: selectedTeams,
        playerIds: selectedPlayers,
        bidIncrement: Number(form.bidIncrement),
        timerSeconds: secs,
      });
      toast.success('Auction created');
      setFormOpen(false);
      navigate(`/auction/${data.auction._id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await apiDelete(`/auctions/${deleteTarget._id}`);
      toast.success('Auction deleted');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Auction lobby"
        title="Auctions"
        subtitle="Track scheduled, live and completed player auctions across the league."
        actions={
          canManage ? (
            <button className="btn-primary btn-sm" onClick={openCreate}>
              <Plus size={14} /> Create auction
            </button>
          ) : null
        }
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={STATUS_TABS} value={status} onChange={setStatus} />
        <Select value={sport} onChange={(e) => setSport(e.target.value)} className="sm:w-56">
          <option value="">All sports</option>
          {SPORTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </div>

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-56 w-full" />
          ))}
        </div>
      ) : error ? (
        <Panel>
          <ErrorState error={error} onRetry={load} />
        </Panel>
      ) : auctions.length ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {auctions.map((auction, index) => {
            const isLive = auction.status === 'live';
            const q = queueStats(auction);
            const tour = tournamentName(auction);
            return (
              <div
                key={auction._id}
                className={`panel panel-hover animate-fade-up flex flex-col p-5 ${
                  isLive ? 'ring-1 ring-danger/40' : ''
                }`}
                style={{ animationDelay: `${index * 40}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {isLive ? (
                      <LiveDot />
                    ) : (
                      <span className={statusTone(auction.status)}>{auction.status}</span>
                    )}
                    <h3 className="mt-2 truncate font-display text-xl font-bold uppercase tracking-wide text-white">
                      {auction.name}
                    </h3>
                    <p className="truncate text-xs text-slate-400">
                      {auction.sport}
                      {tour ? ` · ${tour}` : ''}
                    </p>
                  </div>
                  <Badge tone="upcoming">{auction.sport}</Badge>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays size={13} /> {formatDate(auction.createdAt)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users size={13} /> {auction.participants?.length || 0} teams
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Timer size={13} /> {auction.timerSeconds || 30}s
                  </span>
                </div>

                {isLive && auction.currentPlayer ? (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-3">
                    <PlayerAvatar player={auction.currentPlayer} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{auction.currentPlayer.name}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {auction.currentPlayer.position || auction.currentPlayer.sport}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-base font-bold text-accent-soft">
                        {formatCurrency(
                          auction.currentBid > 0
                            ? auction.currentBid
                            : auction.currentBasePrice || auction.currentPlayer.basePrice
                        )}
                      </p>
                      {auction.currentBidder ? (
                        <span className="flex items-center justify-end gap-1.5 text-[11px] text-slate-300">
                          <TeamLogo team={auction.currentBidder} size={18} />
                          {auction.currentBidder.shortName || auction.currentBidder.name}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">No bids yet</span>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <CircleDollarSign size={13} /> {q.sold}/{q.total} sold
                    </span>
                    <span className="font-semibold text-white">
                      {q.done}/{q.total}
                    </span>
                  </div>
                  <ProgressBar value={q.done} max={q.total || 1} tone={isLive ? 'red' : 'brand'} />
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <Link to={`/auction/${auction._id}`} className={isLive ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}>
                    {isLive ? 'Enter room' : 'Open'} <ArrowUpRight size={14} />
                  </Link>
                  {isAdmin ? (
                    <button
                      className="btn-ghost btn-sm text-red-300 hover:border-danger/40 hover:bg-danger/10"
                      onClick={() => setDeleteTarget(auction)}
                      aria-label={`Delete ${auction.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="No auctions found"
            message={
              canManage
                ? 'Create the first auction to start drafting players.'
                : 'Check back soon for upcoming auctions.'
            }
            icon={Gavel}
            action={
              canManage ? (
                <button className="btn-primary btn-sm" onClick={openCreate}>
                  <Plus size={14} /> Create auction
                </button>
              ) : null
            }
          />
        </Panel>
      )}

      {/* Create auction modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Create auction"
        subtitle="Set up a live player auction with a starting queue"
        size="lg"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setFormOpen(false)} disabled={creating}>
              Cancel
            </button>
            <button className="btn-primary" onClick={submitForm} disabled={creating || refLoading}>
              {creating ? 'Creating…' : 'Create auction'}
            </button>
          </>
        }
      >
        {refLoading ? (
          <LoadingBlock label="Loading teams and players…" rows={3} />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Auction name" required error={formErrors.name} className="sm:col-span-2">
                <Input
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="Premier League Mega Auction"
                />
              </Field>
              <Field label="Sport" required error={formErrors.sport}>
                <Select value={form.sport} onChange={(e) => changeSport(e.target.value)}>
                  <option value="">Select sport…</option>
                  {SPORTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Tournament">
                <Select value={form.tournament} onChange={(e) => setField('tournament', e.target.value)}>
                  <option value="">No tournament</option>
                  {tournaments
                    .filter((t) => !form.sport || t.sport === form.sport)
                    .map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="Bid increment">
                <Select value={form.bidIncrement} onChange={(e) => setField('bidIncrement', e.target.value)}>
                  {BID_INCREMENTS.map((value) => (
                    <option key={value} value={value}>
                      {formatCurrency(value)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Timer (seconds)" error={formErrors.timerSeconds} hint="Between 15 and 120 seconds">
                <Input
                  type="number"
                  min={15}
                  max={120}
                  value={form.timerSeconds}
                  onChange={(e) => setField('timerSeconds', e.target.value)}
                />
              </Field>
            </div>

            <div>
              <p className="label">
                Participants
                {formErrors.participants ? <span className="ml-2 normal-case text-red-300">{formErrors.participants}</span> : null}
              </p>
              {filteredTeams.length ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredTeams.map((team) => {
                    const checked = selectedTeams.includes(team._id);
                    return (
                      <label
                        key={team._id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
                          checked ? 'border-brand/50 bg-brand/10' : 'border-white/10 bg-white/[0.02] hover:border-brand/30'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTeam(team._id)}
                          className="h-4 w-4"
                          style={{ accentColor: '#2563eb' }}
                        />
                        <TeamLogo team={team} size={24} />
                        <span className="truncate text-slate-200">{team.name}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  {form.sport ? 'No teams registered for this sport.' : 'Select a sport to list participating teams.'}
                </p>
              )}
            </div>

            <div>
              <p className="label">Player pool (optional)</p>
              <p className="mb-2 text-xs text-slate-500">
                Leave empty and the backend auto-picks available {form.sport || 'matching'} players for the queue.
              </p>
              {form.sport && filteredPlayers.length ? (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {filteredPlayers.map((player) => {
                    const checked = selectedPlayers.includes(player._id);
                    return (
                      <label
                        key={player._id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
                          checked ? 'border-brand/50 bg-brand/10' : 'border-white/10 bg-white/[0.02] hover:border-brand/30'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePlayer(player._id)}
                          className="h-4 w-4"
                          style={{ accentColor: '#2563eb' }}
                        />
                        <PlayerAvatar player={player} size={26} />
                        <span className="flex-1 truncate text-slate-200">{player.name}</span>
                        <span className="text-[11px] text-slate-500">{player.position || '—'}</span>
                        <span className="text-[11px] text-slate-400">{formatCurrency(player.basePrice)}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  {form.sport ? 'No available players for this sport.' : 'Choose a sport to list available players.'}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete auction"
        confirmLabel="Delete auction"
        message={deleteTarget ? `Delete "${deleteTarget.name}"? All bids and results for this auction will be removed.` : ''}
      />
    </div>
  );
}
