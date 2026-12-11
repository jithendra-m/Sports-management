import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Play, Plus, RotateCw, Search, Square, Trash2 } from 'lucide-react';
import { apiDelete, apiPost } from '../lib/api';
import { useApi, useDebounced } from '../hooks/useApi';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { MATCH_STATUSES, SPORTS } from '../lib/constants';
import { formatDate, scoreLabel } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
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
  Pagination,
  Panel,
  SearchInput,
  SectionHeader,
  Select,
  Spinner,
  Tabs,
  TeamLogo,
} from '../components/ui';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'live', label: 'Live' },
  { value: 'completed', label: 'Completed' },
];

const EMPTY_FORM = {
  sport: 'Cricket',
  tournament: '',
  teamA: '',
  teamB: '',
  venue: '',
  date: '',
  time: '19:00',
  status: 'upcoming',
};

function validate(form) {
  const errors = {};
  if (!form.sport) errors.sport = 'Select a sport';
  if (!form.teamA) errors.teamA = 'Select the first team';
  if (!form.teamB) errors.teamB = 'Select the second team';
  if (form.teamA && form.teamB && form.teamA === form.teamB) errors.teamB = 'Teams must be different';
  if (!form.date) errors.date = 'Pick a match date';
  return errors;
}

export default function Matches() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || '';
  const { canManage } = useAuth();
  const toast = useToast();

  const [sport, setSport] = useState('');
  const [tournament, setTournament] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 250);
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [rowBusy, setRowBusy] = useState(null);

  const { data, loading, error, refetch } = useApi('/matches', {
    params: {
      status: status || undefined,
      sport: sport || undefined,
      tournament: tournament || undefined,
      page,
      limit: 10,
    },
  });
  const { data: tournamentData } = useApi('/tournaments');
  const { data: teamData } = useApi('/teams');

  const tournaments = tournamentData?.tournaments || [];
  const teams = teamData?.teams || [];

  // Any filter change returns to the first page.
  useEffect(() => {
    setPage(1);
  }, [status, sport, tournament, debouncedSearch]);

  useSocketEvent(SOCKET_EVENTS.MATCH_UPDATE, () => refetch({ silent: true }));
  useSocketEvent(SOCKET_EVENTS.MATCH_CREATED, () => refetch({ silent: true }));

  const matches = data?.matches || [];
  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter((m) =>
      [m.matchCode, m.title, m.venue, m.teamA?.name, m.teamB?.name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }, [matches, debouncedSearch]);

  const changeStatus = (value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set('status', value);
    else params.delete('status');
    setSearchParams(params, { replace: true });
  };

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const openForm = () => {
    setForm({ ...EMPTY_FORM });
    setErrors({});
    setFormOpen(true);
  };

  const submitForm = async (event) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSaving(true);
    try {
      await apiPost('/matches', { ...form, tournament: form.tournament || null });
      toast.success('Match scheduled successfully');
      setFormOpen(false);
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startMatch = async (match) => {
    setRowBusy(match._id);
    try {
      await apiPost(`/matches/${match._id}/start`);
      toast.success('Match started');
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRowBusy(null);
    }
  };

  const endMatch = async (match) => {
    setRowBusy(match._id);
    try {
      await apiPost(`/matches/${match._id}/end`);
      toast.success('Match ended');
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRowBusy(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiDelete(`/matches/${deleteTarget._id}`);
      toast.success('Match deleted');
      setDeleteTarget(null);
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const sportTeams = teams.filter((t) => t.sport === form.sport);
  const teamOptions = sportTeams.length ? sportTeams : teams;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Fixtures & results"
        title="Matches"
        subtitle="Browse every fixture, track live action and review completed results across all sports."
        actions={
          <>
            <button className="btn-ghost btn-sm" onClick={() => refetch({ silent: true })}>
              <RotateCw size={14} /> Refresh
            </button>
            {canManage ? (
              <button className="btn-primary btn-sm" onClick={openForm}>
                <Plus size={14} /> Schedule match
              </button>
            ) : null}
          </>
        }
      />

      <Tabs tabs={STATUS_TABS} value={status} onChange={changeStatus} />

      <Panel>
        <div className="grid gap-3 panel-body sm:grid-cols-2 lg:grid-cols-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search team, code, venue or title…" />
          <Select value={sport} onChange={(e) => setSport(e.target.value)}>
            <option value="">All sports</option>
            {SPORTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          {tournaments.length ? (
            <Select value={tournament} onChange={(e) => setTournament(e.target.value)}>
              <option value="">All tournaments</option>
              {tournaments.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
      </Panel>

      <Panel>
        {loading && !data ? (
          <LoadingBlock label="Loading matches…" rows={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : filtered.length ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Match</th>
                    <th>Date &amp; time</th>
                    <th>Venue</th>
                    <th>Status</th>
                    <th>Score</th>
                    <th>Result</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => (
                    <tr key={m._id}>
                      <td>
                        <Link to={`/matches/${m._id}`} className="flex items-center gap-3">
                          <span className="flex items-center gap-1.5">
                            <TeamLogo team={m.teamA} size={30} />
                            <TeamLogo team={m.teamB} size={30} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              {m.matchCode}
                            </span>
                            <span className="block truncate text-sm font-semibold text-white">
                              {m.title || `${m.teamA?.name} vs ${m.teamB?.name}`}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td>
                        <span className="block text-sm text-slate-200">{formatDate(m.date)}</span>
                        <span className="block text-xs text-slate-500">{m.time}</span>
                      </td>
                      <td className="text-slate-300">{m.venue || '—'}</td>
                      <td>{m.status === 'live' ? <LiveDot /> : <Badge tone={m.status}>{m.status}</Badge>}</td>
                      <td className="whitespace-nowrap font-semibold text-white">
                        {m.status === 'upcoming' ? '—' : `${scoreLabel(m.sport, m.scoreA)} – ${scoreLabel(m.sport, m.scoreB)}`}
                      </td>
                      <td>
                        {m.result?.winner ? (
                          <span className="flex items-center gap-2">
                            <TeamLogo team={m.result.winner} size={22} />
                            <span className="text-xs text-slate-300">
                              {m.result.winner.shortName || m.result.winner.name}
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">—</span>
                        )}
                        {m.result?.margin ? (
                          <span className="mt-0.5 block text-[11px] text-slate-500">{m.result.margin}</span>
                        ) : null}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link to={`/matches/${m._id}`} className="btn-ghost btn-sm">
                            <Eye size={14} /> View
                          </Link>
                          {canManage && m.status !== 'live' && m.status !== 'completed' ? (
                            <button
                              className="btn-success btn-sm"
                              disabled={rowBusy === m._id}
                              onClick={() => startMatch(m)}
                            >
                              <Play size={14} /> Start
                            </button>
                          ) : null}
                          {canManage && m.status === 'live' ? (
                            <button
                              className="btn-ghost btn-sm"
                              disabled={rowBusy === m._id}
                              onClick={() => endMatch(m)}
                            >
                              <Square size={14} /> End
                            </button>
                          ) : null}
                          {canManage ? (
                            <button
                              className="btn-danger btn-sm"
                              onClick={() => setDeleteTarget(m)}
                              aria-label={`Delete ${m.matchCode}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-white/5 px-5 py-4">
              <Pagination page={data?.page || 1} pages={data?.pages || 1} total={data?.total} onPage={setPage} />
            </div>
          </>
        ) : (
          <EmptyState
            icon={Search}
            title="No matches found"
            message="Try adjusting the status, sport or tournament filters."
          />
        )}
      </Panel>

      {canManage ? (
        <Modal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          title="Schedule a match"
          subtitle="Create a new fixture — a match code is generated automatically."
          footer={
            <>
              <button className="btn-ghost" onClick={() => setFormOpen(false)} disabled={saving}>
                Cancel
              </button>
              <button className="btn-primary" onClick={submitForm} disabled={saving}>
                {saving ? <Spinner size={15} /> : null} Schedule match
              </button>
            </>
          }
        >
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitForm}>
            <Field label="Sport" required error={errors.sport}>
              <Select
                value={form.sport}
                onChange={(e) => setForm((prev) => ({ ...prev, sport: e.target.value, teamA: '', teamB: '' }))}
              >
                {SPORTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tournament" hint="Optional">
              <Select value={form.tournament} onChange={(e) => updateField('tournament', e.target.value)}>
                <option value="">Friendly / none</option>
                {tournaments.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Team A" required error={errors.teamA}>
              <Select value={form.teamA} onChange={(e) => updateField('teamA', e.target.value)}>
                <option value="">Select team…</option>
                {teamOptions.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Team B" required error={errors.teamB}>
              <Select value={form.teamB} onChange={(e) => updateField('teamB', e.target.value)}>
                <option value="">Select team…</option>
                {teamOptions.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Venue">
              <Input
                value={form.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                placeholder="e.g. Wankhede Stadium"
              />
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => updateField('status', e.target.value)}>
                {MATCH_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date" required error={errors.date}>
              <Input type="date" value={form.date} onChange={(e) => updateField('date', e.target.value)} />
            </Field>
            <Field label="Time">
              <Input type="time" value={form.time} onChange={(e) => updateField('time', e.target.value)} />
            </Field>
          </form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete match"
        confirmLabel="Delete"
        message={`Are you sure you want to delete ${
          deleteTarget?.title || deleteTarget?.matchCode || 'this match'
        }? This action cannot be undone.`}
      />
    </div>
  );
}
