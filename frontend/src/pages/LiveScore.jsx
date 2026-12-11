import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight, Clock3, MapPin, MessageSquare, Radio, Trophy } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { classNames, relativeTime, scoreLabel, shortScore } from '../lib/format';
import {
  Badge,
  CardSkeletonGrid,
  EmptyState,
  ErrorState,
  LiveDot,
  Panel,
  ProgressBar,
  SectionHeader,
  StatCard,
  Tabs,
  TeamLogo,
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

const PROGRESS_MAX = { Cricket: 20, Football: 90, Hockey: 60, Basketball: 48, Kabaddi: 40, Badminton: 3, Tennis: 3 };

function parseProgress(progress) {
  const found = String(progress || '').match(/\d+(\.\d+)?/);
  const value = found ? Number(found[0]) : 0;
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function sideValue(sport, score) {
  if (!score) return 0;
  if (sport === 'Football' || sport === 'Hockey') return score.goals || 0;
  if (sport === 'Cricket') return score.runs || 0;
  if (sport === 'Badminton' || sport === 'Tennis') return score.sets || 0;
  return score.points || score.runs || 0;
}

function leadingSide(match) {
  if (match.sport === 'Cricket' && (match.live?.innings === 'A' || match.live?.innings === 'B')) {
    return match.live.innings;
  }
  const a = sideValue(match.sport, match.scoreA);
  const b = sideValue(match.sport, match.scoreB);
  if (a === b) return null;
  return a > b ? 'A' : 'B';
}

function ScoreboardCard({ match }) {
  const lead = leadingSide(match);
  const progress = parseProgress(match.live?.progress);
  const max = PROGRESS_MAX[match.sport] || 0;
  const commentary = (match.commentary || []).slice(0, 2);

  return (
    <Panel className="panel-hover animate-fade-up overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 px-5 py-3">
        <div className="flex items-center gap-2">
          <Badge tone="muted">{match.sport}</Badge>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{match.matchCode}</span>
        </div>
        <LiveDot />
      </div>

      <div className="grid grid-cols-3 items-center gap-3 px-5 py-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <TeamLogo team={match.teamA} size={56} />
          <p className="truncate text-sm font-semibold text-white">{match.teamA?.shortName || match.teamA?.name}</p>
          <p className={classNames('font-display text-2xl font-bold', lead === 'A' ? 'text-accent-soft' : 'text-white')}>
            {scoreLabel(match.sport, match.scoreA)}
          </p>
        </div>

        <div className="flex flex-col items-center gap-1 text-center">
          <span className="font-display text-xs font-bold uppercase tracking-widest text-slate-500">vs</span>
          <span className="text-[11px] text-slate-400">
            {shortScore(match.sport, match.scoreA)} - {shortScore(match.sport, match.scoreB)}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <TeamLogo team={match.teamB} size={56} />
          <p className="truncate text-sm font-semibold text-white">{match.teamB?.shortName || match.teamB?.name}</p>
          <p className={classNames('font-display text-2xl font-bold', lead === 'B' ? 'text-accent-soft' : 'text-white')}>
            {scoreLabel(match.sport, match.scoreB)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 px-5 pb-3 text-xs text-slate-400">
        {match.venue ? (
          <span className="flex items-center gap-1">
            <MapPin size={13} /> {match.venue}
          </span>
        ) : null}
        {match.live?.remaining ? (
          <span className="flex items-center gap-1">
            <Clock3 size={13} /> {match.live.remaining}
          </span>
        ) : null}
      </div>

      {progress && max ? (
        <div className="px-5 pb-4">
          <ProgressBar value={progress} max={max} label={match.live.progress} tone="red" />
        </div>
      ) : null}

      {commentary.length ? (
        <ul className="space-y-1.5 border-t border-white/5 px-5 py-3">
          {commentary.map((line, index) => {
            const tone = COMMENTARY_TONES[line.type] || COMMENTARY_TONES.info;
            return (
              <li key={line._id || index} className="flex items-start gap-2 text-xs">
                <span className={classNames('mt-1 h-3 w-1 shrink-0 rounded-full', tone.bg)} />
                <span className="min-w-0">
                  <span className={classNames('mr-1.5 font-bold uppercase tracking-wide', tone.text)}>{tone.label}</span>
                  {line.over ? <span className="mr-1 text-slate-500">{line.over}</span> : null}
                  {line.minute ? <span className="mr-1 text-slate-500">{line.minute}'</span> : null}
                  <span className="text-slate-300">{line.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-white/5 px-5 py-3 text-xs text-slate-500">Awaiting first commentary…</p>
      )}

      <div className="border-t border-white/5 px-5 py-3">
        <Link to={`/matches/${match._id}`} className="btn-ghost btn-sm w-full">
          Match centre <ArrowUpRight size={14} />
        </Link>
      </div>
    </Panel>
  );
}

export default function LiveScore() {
  const { data, loading, error, refetch, setData } = useApi('/matches/live');
  const [sport, setSport] = useState('all');

  // Safety-net refresh in case a socket message is missed.
  useEffect(() => {
    const timer = setInterval(() => refetch({ silent: true }), 30000);
    return () => clearInterval(timer);
  }, [refetch]);

  useSocketEvent(SOCKET_EVENTS.MATCH_UPDATE, (payload) => {
    if (payload?.action === 'deleted') {
      setData((prev) => {
        if (!prev) return prev;
        const matches = (prev.matches || []).filter((m) => m._id !== payload.matchId);
        return { ...prev, count: matches.length, matches };
      });
      return;
    }
    if (!payload?._id) return;
    setData((prev) => {
      if (!prev) return prev;
      const others = (prev.matches || []).filter((m) => m._id !== payload._id);
      const matches =
        payload.status === 'live'
          ? [...others, payload].sort((a, b) => new Date(a.date) - new Date(b.date))
          : others;
      return { ...prev, count: matches.length, matches };
    });
  });

  const matches = data?.matches || [];

  const sports = useMemo(() => Array.from(new Set(matches.map((m) => m.sport))).sort(), [matches]);

  const stats = useMemo(() => {
    const commentaryCount = matches.reduce((sum, m) => sum + (m.commentary?.length || 0), 0);
    const updatedAt = matches.reduce((latest, m) => {
      const timestamp = m.live?.updatedAt ? new Date(m.live.updatedAt).getTime() : 0;
      return timestamp > latest ? timestamp : latest;
    }, 0);
    return { live: matches.length, sports: sports.length, commentary: commentaryCount, updatedAt };
  }, [matches, sports]);

  const activeSport = sport !== 'all' && !sports.includes(sport) ? 'all' : sport;
  const visible = activeSport === 'all' ? matches : matches.filter((m) => m.sport === activeSport);
  const tabs = [
    { value: 'all', label: 'All', count: matches.length },
    ...sports.map((s) => ({ value: s, label: s, count: matches.filter((m) => m.sport === s).length })),
  ];

  const header = (
    <SectionHeader
      eyebrow="Live centre"
      title="Live Scores"
      subtitle="Every ongoing fixture streaming in real time — scores, commentary and match progress."
      actions={
        <Link to="/matches?status=upcoming" className="btn-ghost btn-sm">
          Upcoming fixtures
        </Link>
      }
    />
  );

  if (loading && !data) {
    return (
      <div className="space-y-6">
        {header}
        <CardSkeletonGrid count={3} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <Panel>
          <ErrorState error={error} onRetry={refetch} />
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Radio} label="Live matches" value={stats.live} hint="Streaming right now" tone="red" />
        <StatCard icon={Trophy} label="Sports in play" value={stats.sports} tone="cyan" delay={60} />
        <StatCard icon={MessageSquare} label="Commentary entries" value={stats.commentary} tone="green" delay={120} />
        <StatCard
          icon={Activity}
          label="Last update"
          value={relativeTime(stats.updatedAt || undefined)}
          hint="Auto-refresh every 30s"
          delay={180}
        />
      </div>

      {!matches.length ? (
        <Panel>
          <EmptyState
            icon={Radio}
            title="No matches are live right now"
            message="When a fixture kicks off it will appear here with live scores and commentary."
            action={
              <Link to="/matches?status=upcoming" className="btn-primary btn-sm">
                Browse upcoming fixtures
              </Link>
            }
          />
        </Panel>
      ) : (
        <>
          <Tabs tabs={tabs} value={activeSport} onChange={setSport} />

          {visible.length ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {visible.map((m) => (
                <ScoreboardCard key={m._id} match={m} />
              ))}
            </div>
          ) : (
            <Panel>
              <EmptyState
                icon={Radio}
                title="Nothing live in this sport"
                message="Try another sport or head back to the full live centre."
              />
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
