import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock3, MapPin, MessageSquare, Pencil, Play, RotateCw, Send, Square } from 'lucide-react';
import { apiGet, apiPatch, apiPost } from '../lib/api';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { classNames, formatDate, relativeTime, scoreLabel } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LiveDot,
  LoadingBlock,
  Modal,
  Panel,
  PanelHeader,
  PlayerAvatar,
  ProgressBar,
  SectionHeader,
  Select,
  Spinner,
  TeamLogo,
  Textarea,
} from '../components/ui';

const COMMENTARY_TONES = {
  boundary: { label: 'Four', text: 'text-green-300', bg: 'bg-pitch' },
  six: { label: 'Six', text: 'text-cyan-300', bg: 'bg-accent' },
  wicket: { label: 'Wicket', text: 'text-red-300', bg: 'bg-danger' },
  goal: { label: 'Goal', text: 'text-blue-300', bg: 'bg-brand' },
  card: { label: 'Card', text: 'text-amber-300', bg: 'bg-warn' },
  point: { label: 'Point', text: 'text-cyan-300', bg: 'bg-accent' },
  milestone: { label: 'Milestone', text: 'text-brand-glow', bg: 'bg-brand-glow' },
  info: { label: 'Update', text: 'text-slate-300', bg: 'bg-white/30' },
};

const COMMENTARY_TYPES = ['info', 'boundary', 'six', 'wicket', 'goal', 'card', 'point', 'milestone'];

const PROGRESS_MAX = { Cricket: 20, Football: 90, Hockey: 60, Basketball: 48, Kabaddi: 40, Badminton: 3, Tennis: 3 };

function parseProgress(progress) {
  const found = String(progress || '').match(/\d+(\.\d+)?/);
  const value = found ? Number(found[0]) : 0;
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** Which numeric fields an admin should edit for a given sport. */
function scoreFieldsFor(sport) {
  if (sport === 'Cricket') {
    return [
      { key: 'runs', label: 'Runs' },
      { key: 'wickets', label: 'Wickets' },
      { key: 'overs', label: 'Overs' },
    ];
  }
  if (sport === 'Football' || sport === 'Hockey') return [{ key: 'goals', label: 'Goals' }];
  if (sport === 'Basketball' || sport === 'Kabaddi') return [{ key: 'points', label: 'Points' }];
  if (sport === 'Badminton' || sport === 'Tennis') return [{ key: 'sets', label: 'Sets' }];
  return [{ key: 'points', label: 'Points' }];
}

function scoreToFields(score) {
  return {
    runs: score?.runs ?? 0,
    wickets: score?.wickets ?? 0,
    overs: score?.overs ?? 0,
    goals: score?.goals ?? 0,
    points: score?.points ?? 0,
    sets: score?.sets ?? 0,
  };
}

function fieldsToNumeric(fields) {
  return {
    runs: Number(fields.runs) || 0,
    wickets: Number(fields.wickets) || 0,
    overs: Number(fields.overs) || 0,
    goals: Number(fields.goals) || 0,
    points: Number(fields.points) || 0,
    sets: Number(fields.sets) || 0,
  };
}

export default function MatchDetail() {
  const { id } = useParams();
  const { canManage } = useAuth();
  const toast = useToast();

  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const [scoreOpen, setScoreOpen] = useState(false);
  const [form, setForm] = useState(null);

  const [commentary, setCommentary] = useState({ text: '', over: '', minute: '', type: 'info' });
  const [addingCommentary, setAddingCommentary] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet(`/matches/${id}`);
      setMatch(data.match);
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

  /* ------------------------- real-time subscriptions ------------------------ */
  useSocketEvent(
    SOCKET_EVENTS.MATCH_UPDATE,
    (payload) => {
      if (payload?._id && String(payload._id) === String(id)) setMatch(payload);
    },
    { join: 'join:match', id }
  );

  useSocketEvent(
    SOCKET_EVENTS.COMMENTARY_NEW,
    (payload) => {
      const entry = payload?.entry;
      if (!entry) return;
      if (payload.matchId && String(payload.matchId) !== String(id)) return;
      setMatch((prev) => {
        if (!prev) return prev;
        const list = prev.commentary || [];
        if (entry._id && list.some((line) => line._id === entry._id)) return prev;
        return { ...prev, commentary: [entry, ...list] };
      });
    },
    { join: 'join:match', id }
  );

  const run = async (label, fn) => {
    setBusy(true);
    try {
      await fn();
      toast.success(label);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startMatch = () =>
    run('Match started', async () => {
      const data = await apiPost(`/matches/${id}/start`);
      setMatch(data.match);
    });

  const endMatch = () =>
    run('Match ended', async () => {
      const data = await apiPost(`/matches/${id}/end`);
      setMatch(data.match);
    });

  const openScoreModal = () => {
    setForm({
      scoreA: scoreToFields(match.scoreA),
      scoreB: scoreToFields(match.scoreB),
      status: match.status,
      progress: match.live?.progress || '',
      remaining: match.live?.remaining || '',
      target: match.live?.target ?? '',
      winner: match.result?.winner?._id || '',
      margin: match.result?.margin || '',
      summary: match.result?.summary || '',
    });
    setScoreOpen(true);
  };

  const updateForm = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const updateScoreField = (side, key, value) =>
    setForm((prev) => ({ ...prev, [side]: { ...prev[side], [key]: value } }));

  const submitScore = async () => {
    setBusy(true);
    try {
      const data = await apiPatch(`/matches/${id}/score`, {
        scoreA: fieldsToNumeric(form.scoreA),
        scoreB: fieldsToNumeric(form.scoreB),
        status: form.status,
        live: { progress: form.progress, remaining: form.remaining, target: Number(form.target) || 0 },
        result: { winner: form.winner || null, margin: form.margin, summary: form.summary },
      });
      setMatch(data.match);
      setScoreOpen(false);
      toast.success('Score updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitCommentary = async (event) => {
    event.preventDefault();
    if (!commentary.text.trim()) {
      toast.warning('Commentary text is required');
      return;
    }
    setAddingCommentary(true);
    try {
      const data = await apiPost(`/matches/${id}/commentary`, {
        text: commentary.text.trim(),
        type: commentary.type,
        over: commentary.over,
        minute: commentary.minute,
      });
      setMatch((prev) => (prev ? { ...prev, commentary: [data.entry, ...(prev.commentary || [])] } : prev));
      setCommentary({ text: '', over: '', minute: '', type: 'info' });
      toast.success('Commentary added');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingCommentary(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <SectionHeader eyebrow="Match centre" title="Match" subtitle="Loading fixture details…" />
        <Panel>
          <LoadingBlock label="Loading match…" rows={5} />
        </Panel>
      </div>
    );
  }

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!match) {
    return (
      <EmptyState
        title="Match not found"
        message="This fixture may have been removed."
        action={
          <Link to="/matches" className="btn-primary btn-sm">
            All matches
          </Link>
        }
      />
    );
  }

  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';
  const commentaryFeed = match.commentary || [];
  const commentFields = scoreFieldsFor(match.sport);
  const progress = parseProgress(match.live?.progress);
  const progressMax = PROGRESS_MAX[match.sport] || 0;

  const commentaryTeam = (ref) => {
    if (!ref) return null;
    if (typeof ref === 'object' && ref.name) return ref;
    if (String(ref) === String(match.teamA?._id)) return match.teamA;
    if (String(ref) === String(match.teamB?._id)) return match.teamB;
    return null;
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow={match.matchCode}
        title={match.title || `${match.teamA?.name} vs ${match.teamB?.name}`}
        subtitle={[match.sport, match.tournament?.name, match.venue].filter(Boolean).join(' · ')}
        actions={
          <>
            <Link to="/matches" className="btn-ghost btn-sm">
              <ArrowLeft size={14} /> All matches
            </Link>
            {canManage ? (
              <>
                {match.status !== 'live' && match.status !== 'completed' ? (
                  <button className="btn-success btn-sm" disabled={busy} onClick={startMatch}>
                    <Play size={14} /> Start
                  </button>
                ) : null}
                {isLive ? (
                  <button className="btn-ghost btn-sm" disabled={busy} onClick={endMatch}>
                    <Square size={14} /> End
                  </button>
                ) : null}
                <button className="btn-primary btn-sm" disabled={busy} onClick={openScoreModal}>
                  <Pencil size={14} /> Update score
                </button>
              </>
            ) : (
              <>
                <button className="btn-ghost btn-sm" onClick={load}>
                  <RotateCw size={14} /> Refresh
                </button>
                <Badge tone="muted">Read only</Badge>
              </>
            )}
          </>
        }
      />

      {/* Hero scoreboard */}
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-5 py-3">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{match.matchCode}</span>
          {isLive ? <LiveDot /> : <Badge tone={match.status}>{match.status}</Badge>}
        </div>

        <div className="grid grid-cols-1 items-center gap-5 px-5 py-6 sm:grid-cols-[1fr_auto_1fr]">
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamLogo team={match.teamA} size={84} />
            <p className="font-display text-lg font-bold uppercase tracking-wide text-white">{match.teamA?.name}</p>
            <p className="font-display text-3xl font-bold text-white">{scoreLabel(match.sport, match.scoreA)}</p>
          </div>

          <div className="flex flex-col items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-slate-500">vs</span>
            {match.tournament?.name ? <Badge tone="muted">{match.tournament.name}</Badge> : null}
          </div>

          <div className="flex flex-col items-center gap-2 text-center">
            <TeamLogo team={match.teamB} size={84} />
            <p className="font-display text-lg font-bold uppercase tracking-wide text-white">{match.teamB?.name}</p>
            <p className="font-display text-3xl font-bold text-white">{scoreLabel(match.sport, match.scoreB)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 border-t border-white/5 px-5 py-3 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <CalendarDays size={13} /> {formatDate(match.date)}
          </span>
          <span className="flex items-center gap-1">
            <Clock3 size={13} /> {match.time}
          </span>
          {match.venue ? (
            <span className="flex items-center gap-1">
              <MapPin size={13} /> {match.venue}
            </span>
          ) : null}
        </div>
      </Panel>

      {/* Result */}
      {isCompleted && (match.result?.winner || match.result?.summary || match.result?.manOfTheMatch) ? (
        <Panel>
          <PanelHeader title="Result" subtitle={match.result?.margin || undefined} />
          <div className="panel-body space-y-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              {match.result?.winner ? (
                <div className="flex items-center gap-3">
                  <TeamLogo team={match.result.winner} size={44} />
                  <div>
                    <p className="text-sm font-semibold text-white">{match.result.winner.name} won</p>
                    {match.result.margin ? <p className="text-xs text-slate-400">by {match.result.margin}</p> : null}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-300">Match ended without a recorded winner.</p>
              )}

              {match.result?.manOfTheMatch ? (
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                  <PlayerAvatar player={match.result.manOfTheMatch} size={44} />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Man of the match</p>
                    <p className="text-sm font-semibold text-white">{match.result.manOfTheMatch.name}</p>
                    {match.result.manOfTheMatch.position ? (
                      <p className="text-xs text-slate-400">{match.result.manOfTheMatch.position}</p>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
            {match.result?.summary ? <p className="text-sm text-slate-300">{match.result.summary}</p> : null}
          </div>
        </Panel>
      ) : null}

      {/* Live progress */}
      {isLive ? (
        <Panel>
          <PanelHeader
            title="Live match"
            subtitle={match.live?.innings && match.live.innings !== 'none' ? `Innings ${match.live.innings}` : 'In progress'}
          />
          <div className="panel-body space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Progress</p>
                <p className="mt-1 text-sm font-semibold text-white">{match.live?.progress || '—'}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Remaining</p>
                <p className="mt-1 text-sm font-semibold text-white">{match.live?.remaining || '—'}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Target</p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {match.live?.target ? match.live.target : '—'}
                </p>
              </div>
            </div>
            {progress && progressMax ? (
              <ProgressBar value={progress} max={progressMax} label={match.live?.progress} tone="red" />
            ) : null}
          </div>
        </Panel>
      ) : null}

      {/* Commentary */}
      <Panel>
        <PanelHeader
          title="Commentary"
          subtitle="Newest first · updating live"
          actions={<Badge tone="muted">{commentaryFeed.length}</Badge>}
        />

        {canManage ? (
          <form className="space-y-3 border-b border-white/5 p-4" onSubmit={submitCommentary}>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Commentary" className="sm:col-span-1">
                <Input
                  value={commentary.text}
                  onChange={(e) => setCommentary((prev) => ({ ...prev, text: e.target.value }))}
                  placeholder="Ball-by-ball update…"
                />
              </Field>
              <Field label="Over">
                <Input
                  value={commentary.over}
                  onChange={(e) => setCommentary((prev) => ({ ...prev, over: e.target.value }))}
                  placeholder="12.3"
                />
              </Field>
              <Field label="Minute">
                <Input
                  value={commentary.minute}
                  onChange={(e) => setCommentary((prev) => ({ ...prev, minute: e.target.value }))}
                  placeholder="34"
                />
              </Field>
              <Field label="Type">
                <Select
                  value={commentary.type}
                  onChange={(e) => setCommentary((prev) => ({ ...prev, type: e.target.value }))}
                >
                  {COMMENTARY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="btn-primary btn-sm" disabled={addingCommentary}>
                {addingCommentary ? <Spinner size={14} /> : <Send size={14} />} Post commentary
              </button>
            </div>
          </form>
        ) : null}

        {commentaryFeed.length ? (
          <ul className="max-h-[560px] space-y-2 overflow-y-auto p-4">
            {commentaryFeed.map((line, index) => {
              const tone = COMMENTARY_TONES[line.type] || COMMENTARY_TONES.info;
              const team = commentaryTeam(line.team);
              return (
                <li
                  key={line._id || index}
                  className="flex animate-fade-up gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5"
                >
                  <span className={classNames('mt-1 h-8 w-1 shrink-0 rounded-full', tone.bg)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={classNames('text-[10px] font-bold uppercase tracking-wide', tone.text)}>
                        {tone.label}
                      </span>
                      {line.over ? <span className="text-[11px] text-slate-500">{line.over}</span> : null}
                      {line.minute ? <span className="text-[11px] text-slate-500">{line.minute}'</span> : null}
                      <span className="ml-auto text-[11px] text-slate-500">{relativeTime(line.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-200">{line.text}</p>
                    {team ? (
                      <span className="mt-1.5 flex items-center gap-1.5">
                        <TeamLogo team={team} size={20} />
                        <span className="text-[11px] text-slate-400">{team.shortName || team.name}</span>
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={MessageSquare}
            title="No commentary yet"
            message="Live ball-by-ball updates will appear here as the match unfolds."
          />
        )}
      </Panel>

      {/* Cricket scorecard */}
      {match.sport === 'Cricket' && match.innings?.length ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {match.innings.map((innings, index) => (
            <Panel key={innings.label || index}>
              <PanelHeader
                title={innings.label || `Innings ${index + 1}`}
                subtitle={`${innings.runs ?? 0}/${innings.wickets ?? 0} (${innings.overs ?? 0} ov)`}
                actions={innings.team?.name ? <TeamLogo team={innings.team} size={30} /> : null}
              />
              <div className="panel-body space-y-5">
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Batting</p>
                  <div className="table-wrap">
                    <table className="table min-w-[420px]">
                      <thead>
                        <tr>
                          <th>Batter</th>
                          <th className="text-right">R</th>
                          <th className="text-right">B</th>
                          <th className="text-right">4s</th>
                          <th className="text-right">6s</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(innings.batting || []).map((batter, i) => (
                          <tr key={`${batter.name}-${i}`}>
                            <td className="text-slate-200">{batter.name}</td>
                            <td className="text-right">{batter.runs ?? 0}</td>
                            <td className="text-right">{batter.balls ?? 0}</td>
                            <td className="text-right">{batter.fours ?? 0}</td>
                            <td className="text-right">{batter.sixes ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Bowling</p>
                  <div className="table-wrap">
                    <table className="table min-w-[420px]">
                      <thead>
                        <tr>
                          <th>Bowler</th>
                          <th className="text-right">O</th>
                          <th className="text-right">R</th>
                          <th className="text-right">W</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(innings.bowling || []).map((bowler, i) => (
                          <tr key={`${bowler.name}-${i}`}>
                            <td className="text-slate-200">{bowler.name}</td>
                            <td className="text-right">{bowler.overs ?? 0}</td>
                            <td className="text-right">{bowler.runs ?? 0}</td>
                            <td className="text-right">{bowler.wickets ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      ) : null}

      {/* Score update modal */}
      {canManage && form ? (
        <Modal
          open={scoreOpen}
          onClose={() => setScoreOpen(false)}
          title="Update score"
          subtitle="Edit the score, live status and result for this match."
          footer={
            <>
              <button className="btn-ghost" onClick={() => setScoreOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn-primary" onClick={submitScore} disabled={busy}>
                {busy ? <Spinner size={15} /> : null} Save score
              </button>
            </>
          }
        >
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { side: 'scoreA', team: match.teamA },
                { side: 'scoreB', team: match.teamB },
              ].map(({ side, team }) => (
                <div key={side} className="rounded-xl border border-white/10 p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <TeamLogo team={team} size={28} />
                    <span className="text-sm font-semibold text-white">{team?.shortName || team?.name}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {commentFields.map((field) => (
                      <Field key={field.key} label={field.label}>
                        <Input
                          type="number"
                          min="0"
                          value={form[side][field.key]}
                          onChange={(e) => updateScoreField(side, field.key, e.target.value)}
                        />
                      </Field>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Status">
                <Select value={form.status} onChange={(e) => updateForm('status', e.target.value)}>
                  {['upcoming', 'live', 'completed', 'abandoned'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Progress">
                <Input
                  value={form.progress}
                  onChange={(e) => updateForm('progress', e.target.value)}
                  placeholder="e.g. 12.3 overs"
                />
              </Field>
              <Field label="Remaining">
                <Input
                  value={form.remaining}
                  onChange={(e) => updateForm('remaining', e.target.value)}
                  placeholder="e.g. 46 balls"
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Target">
                <Input
                  type="number"
                  min="0"
                  value={form.target}
                  onChange={(e) => updateForm('target', e.target.value)}
                />
              </Field>
              <Field label="Winner">
                <Select value={form.winner} onChange={(e) => updateForm('winner', e.target.value)}>
                  <option value="">No winner</option>
                  <option value={match.teamA?._id}>{match.teamA?.name}</option>
                  <option value={match.teamB?._id}>{match.teamB?.name}</option>
                </Select>
              </Field>
              <Field label="Margin">
                <Input
                  value={form.margin}
                  onChange={(e) => updateForm('margin', e.target.value)}
                  placeholder="e.g. 5 wickets"
                />
              </Field>
            </div>

            <Field label="Result summary">
              <Textarea
                rows={2}
                value={form.summary}
                onChange={(e) => updateForm('summary', e.target.value)}
                placeholder="Short match summary…"
              />
            </Field>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
