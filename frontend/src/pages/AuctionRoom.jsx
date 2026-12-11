import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CircleDollarSign,
  Gavel,
  Pause,
  Play,
  RotateCw,
  SkipForward,
  TrendingUp,
  Ban,
  CheckCircle2,
  Timer,
  Users,
} from 'lucide-react';
import { apiGet, apiPost } from '../lib/api';
import { SOCKET_EVENTS, useSocketEvent } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime, relativeTime, statusTone } from '../lib/format';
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
  TeamLogo,
} from '../components/ui';

function BidFeed({ bids }) {
  if (!bids.length) {
    return <p className="px-5 py-8 text-center text-sm text-slate-500">No bids placed yet. Be the first to bid.</p>;
  }
  return (
    <ul className="max-h-[380px] space-y-2 overflow-y-auto p-4">
      {bids.map((bid, index) => (
        <li
          key={`${bid._id || bid.at}-${index}`}
          className="flex animate-fade-up items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5"
        >
          <TeamLogo team={bid.team} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{bid.team?.name || 'Unknown team'}</p>
            <p className="truncate text-[11px] text-slate-400">
              {bid.player?.name ? `${bid.player.name} · ` : ''}
              {relativeTime(bid.createdAt || bid.at)}
            </p>
          </div>
          <span className="font-display text-base font-bold text-accent-soft">{formatCurrency(bid.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function AuctionRoom() {
  const { id } = useParams();
  const { isAuthenticated, canManage } = useAuth();
  const toast = useToast();

  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [bidAmount, setBidAmount] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const timerRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [auctionData, historyData] = await Promise.all([
        apiGet(`/auctions/${id}`),
        apiGet(`/auctions/${id}/history`).catch(() => ({ bids: [] })),
      ]);
      setAuction(auctionData.auction);
      setBids(historyData.bids || []);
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
  useSocketEvent(SOCKET_EVENTS.AUCTION_UPDATE, (payload) => {
    const next = payload?.auction || payload;
    if (!next || !next._id) return;
    if (String(next._id) !== String(id)) return;
    setAuction(next);
  }, { join: 'join:auction', id });

  useSocketEvent(SOCKET_EVENTS.AUCTION_BID, (payload) => {
    if (!payload?.auction) return;
    if (String(payload.auction._id) !== String(id)) return;
    setAuction(payload.auction);
    setBids((prev) => [payload.bid, ...prev].slice(0, 60));
  });

  useSocketEvent(SOCKET_EVENTS.AUCTION_SOLD, (payload) => {
    if (!payload?.auction) return;
    if (String(payload.auction._id) !== String(id)) return;
    setAuction(payload.auction);
    toast.success(`${payload.player?.name} sold to ${payload.team?.name} for ${formatCurrency(payload.player?.soldPrice)}`);
  });

  /* ------------------------------ bid timer -------------------------------- */
  useEffect(() => {
    const duration = auction?.timerSeconds || 30;
    setSecondsLeft(duration);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 0 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [auction?.currentBid, auction?.currentPlayer, auction?.timerSeconds]);

  const minimumBid = useMemo(() => {
    if (!auction) return 0;
    if (auction.currentBid > 0) return auction.currentBid + (auction.bidIncrement || 100000);
    return auction.currentPlayer?.basePrice || auction.currentBasePrice || 0;
  }, [auction]);

  useEffect(() => {
    if (minimumBid) setBidAmount(String(minimumBid));
  }, [minimumBid]);

  useEffect(() => {
    if (auction?.participants?.length && !selectedTeam) {
      setSelectedTeam(auction.participants[0]._id);
    }
  }, [auction, selectedTeam]);

  /* -------------------------------- actions -------------------------------- */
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

  const placeBid = async () => {
    if (!isAuthenticated) {
      toast.warning('Sign in as an admin or manager to place bids.');
      return;
    }
    if (!selectedTeam) {
      toast.warning('Select a team to bid on behalf of.');
      return;
    }
    await run('Bid placed', async () => {
      const data = await apiPost(`/auctions/${id}/bid`, { teamId: selectedTeam, amount: Number(bidAmount) });
      setAuction(data.auction);
      setBids((prev) => [data.bid, ...prev].slice(0, 60));
    });
  };

  if (loading) {
    return (
      <Panel>
        <LoadingBlock label="Opening the auction room…" rows={5} />
      </Panel>
    );
  }
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!auction) return <EmptyState title="Auction not found" />;

  const currentPlayer = auction.currentPlayer;
  const leadingTeam = auction.currentBidder;
  const sold = (auction.queue || []).filter((q) => q.status === 'sold');
  const pending = (auction.queue || []).filter((q) => q.status === 'pending');
  const isLive = auction.status === 'live';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/auction" className="btn-ghost btn-sm">
          <ArrowLeft size={14} /> All auctions
        </Link>
        <Badge tone={auction.status}>{auction.status}</Badge>
        {isLive ? <span className="badge-live">ON AIR</span> : null}
      </div>

      <SectionHeader
        eyebrow={`${auction.sport} auction`}
        title={auction.name}
        subtitle={auction.tournament?.name ? `Linked tournament: ${auction.tournament.name}` : 'Independent auction event'}
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              {auction.status !== 'live' ? (
                <button className="btn-success btn-sm" disabled={busy} onClick={() => run('Auction started', async () => setAuction((await apiPost(`/auctions/${id}/start`)).auction))}>
                  <Play size={14} /> Start
                </button>
              ) : (
                <button className="btn-ghost btn-sm" disabled={busy} onClick={() => run('Auction paused', async () => setAuction((await apiPost(`/auctions/${id}/pause`)).auction))}>
                  <Pause size={14} /> Pause
                </button>
              )}
              <button className="btn-ghost btn-sm" disabled={busy} onClick={() => run('Next player on the block', async () => setAuction((await apiPost(`/auctions/${id}/next`)).auction))}>
                <SkipForward size={14} /> Next player
              </button>
              <button className="btn-primary btn-sm" disabled={busy || !auction.currentBidder} onClick={() => run('Player sold', async () => setAuction((await apiPost(`/auctions/${id}/sold`)).auction))}>
                <CheckCircle2 size={14} /> Sold
              </button>
              <button className="btn-ghost btn-sm" disabled={busy || !currentPlayer} onClick={() => run('Marked unsold', async () => setAuction((await apiPost(`/auctions/${id}/unsold`)).auction))}>
                <Ban size={14} /> Unsold
              </button>
            </div>
          ) : (
            <button className="btn-ghost btn-sm" onClick={load}>
              <RotateCw size={14} /> Refresh
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* On the block */}
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="On the block"
            subtitle={currentPlayer ? 'Player currently taking bids' : 'Waiting for the next player'}
            actions={
              isLive ? (
                <span className="badge-upcoming">
                  <Timer size={12} /> {secondsLeft}s window
                </span>
              ) : (
                <Badge tone="muted">Idle</Badge>
              )
            }
          />
          {currentPlayer ? (
            <div className="grid gap-5 p-5 lg:grid-cols-[240px_1fr]">
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-brand/25 via-navy-800 to-navy-900 p-5 text-center">
                <PlayerAvatar player={currentPlayer} size={112} className="mx-auto" />
                <h3 className="mt-3 font-display text-xl font-bold uppercase tracking-wide text-white">{currentPlayer.name}</h3>
                <p className="text-xs text-slate-300">
                  {currentPlayer.position} · {currentPlayer.sport}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  <span className="badge-muted">{currentPlayer.country}</span>
                  <span className="badge-muted">Age {currentPlayer.age ?? '—'}</span>
                </div>
                <div className="mt-4 rounded-xl border border-white/10 bg-navy-950/60 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Base price</p>
                  <p className="font-display text-lg font-bold text-white">{formatCurrency(currentPlayer.basePrice)}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-brand/30 bg-gradient-to-r from-brand/20 to-transparent p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-glow">Current highest bid</p>
                  <p className="mt-1 font-display text-4xl font-bold text-white">
                    {auction.currentBid ? formatCurrency(auction.currentBid) : '—'}
                  </p>
                  {leadingTeam ? (
                    <div className="mt-3 flex items-center gap-3">
                      <TeamLogo team={leadingTeam} size={40} />
                      <div>
                        <p className="text-sm font-semibold text-white">{leadingTeam.name}</p>
                        <p className="text-xs text-slate-300">
                          Purse left {formatCurrency(leadingTeam.purseRemaining)} · Increment {formatCurrency(auction.bidIncrement)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-300">No bids yet — base price {formatCurrency(currentPlayer.basePrice)}</p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Minimum next bid</p>
                    <p className="mt-1 font-display text-lg font-bold text-accent-soft">{formatCurrency(minimumBid)}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Players remaining</p>
                    <p className="mt-1 font-display text-lg font-bold text-white">
                      {pending.length + (currentPlayer ? 1 : 0)}
                    </p>
                  </div>
                </div>

                {/* Bid console */}
                <div className="rounded-2xl border border-white/10 bg-navy-900/60 p-4">
                  <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
                    <Gavel size={14} className="text-brand-glow" /> Bid console
                  </p>
                  <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                    <label className="block">
                      <span className="label">Team</span>
                      <select
                        className="input"
                        value={selectedTeam}
                        onChange={(e) => setSelectedTeam(e.target.value)}
                        disabled={!isLive}
                      >
                        <option value="">Select team…</option>
                        {auction.participants?.map((team) => (
                          <option key={team._id} value={team._id}>
                            {team.name} — {formatCurrency(team.purseRemaining)} left
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="label">Amount</span>
                      <input
                        type="number"
                        className="input"
                        step="50000"
                        value={bidAmount}
                        onChange={(e) => setBidAmount(e.target.value)}
                        disabled={!isLive}
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {[1, 2, 3, 5].map((mult) => {
                      const value = minimumBid + (mult - 1) * (auction.bidIncrement || 100000);
                      return (
                        <button
                          key={mult}
                          className="btn-ghost btn-sm"
                          disabled={!isLive}
                          onClick={() => setBidAmount(String(value))}
                        >
                          +{mult === 1 ? 'base' : `${mult - 1}x`}
                        </button>
                      );
                    })}
                    <button className="btn-primary ml-auto" disabled={busy || !isLive} onClick={placeBid}>
                      <TrendingUp size={15} /> Place bid
                    </button>
                  </div>
                  {!isAuthenticated ? (
                    <p className="mt-2 text-xs text-amber-200">
                      <Link to="/login" className="underline">
                        Sign in
                      </Link>{' '}
                      to place bids on behalf of a team.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title={auction.status === 'completed' ? 'Auction completed' : 'No player on the block'}
              message="Use “Next player” to bring the next registered player up for bidding."
              icon={Gavel}
            />
          )}
        </Panel>

        {/* Bid feed */}
        <Panel>
          <PanelHeader
            title="Live bid feed"
            subtitle="Highest bids arrive in real time"
            actions={<Badge tone="muted">{bids.length}</Badge>}
          />
          <BidFeed bids={bids} />
        </Panel>
      </div>

      {/* Team purses */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {auction.participants?.map((team) => {
          const total = team.budget || 1;
          return (
            <Panel key={team._id} className="panel-hover p-5">
              <div className="flex items-center gap-3">
                <TeamLogo team={team} size={44} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{team.name}</p>
                  <p className="text-xs text-slate-400">{team.shortName}</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Purse remaining</span>
                  <span className="font-semibold text-white">{formatCurrency(team.purseRemaining)}</span>
                </div>
                <ProgressBar value={team.purseRemaining} max={total} tone="green" />
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{team._id === leadingTeam?._id ? 'Leading bidder' : 'Idle'}</span>
                  <span>Budget {formatCurrency(total)}</span>
                </div>
              </div>
            </Panel>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="Purchased players" subtitle={`${sold.length} players acquired in this auction`} actions={<CircleDollarSign size={15} className="text-slate-500" />} />
          {sold.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Team</th>
                    <th className="text-right">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {sold.map((entry) => (
                    <tr key={entry.player?._id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <PlayerAvatar player={entry.player} size={34} />
                          <div>
                            <p className="text-sm font-semibold text-white">{entry.player?.name}</p>
                            <p className="text-xs text-slate-400">{entry.player?.position}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <TeamLogo team={entry.soldTo} size={26} />
                          <span className="text-xs text-slate-300">{entry.soldTo?.shortName || entry.soldTo?.name}</span>
                        </div>
                      </td>
                      <td className="text-right font-semibold text-accent-soft">{formatCurrency(entry.soldPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No sales yet" message="Purchased players will be listed here as soon as the hammer falls." />
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Auction queue" subtitle={`${pending.length} players still waiting`} actions={<Users size={15} className="text-slate-500" />} />
          {pending.length ? (
            <ul className="max-h-[420px] space-y-2 overflow-y-auto p-4">
              {pending.map((entry) => (
                <li key={entry.player?._id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5">
                  <PlayerAvatar player={entry.player} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{entry.player?.name}</p>
                    <p className="truncate text-[11px] text-slate-400">
                      {entry.player?.position} · {entry.player?.country}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-300">{formatCurrency(entry.basePrice)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Queue empty" message="Every registered player has been auctioned." />
          )}
        </Panel>
      </div>

      <p className="text-center text-[11px] text-slate-600">
        Last updated {formatDateTime(auction.updatedAt)} · status <span className={statusTone(auction.status)}>{auction.status}</span>
      </p>
    </div>
  );
}
