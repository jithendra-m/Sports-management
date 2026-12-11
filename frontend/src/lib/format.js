export function formatCurrency(value, compact = true) {
  const amount = Number(value) || 0;
  if (!compact) return `₹${amount.toLocaleString('en-IN')}`;
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatNumber(value) {
  return (Number(value) || 0).toLocaleString('en-IN');
}

export function formatDate(date, options = {}) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  });
}

export function formatDateTime(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function relativeTime(date) {
  if (!date) return '—';
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.round(diff / 60000);
  if (Math.abs(minutes) < 1) return 'just now';
  if (Math.abs(minutes) < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return formatDate(date);
}

export function countdownLabel(date) {
  if (!date) return '';
  const target = new Date(date).getTime();
  const diff = target - Date.now();
  if (diff <= 0) return 'Started';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

/** Human readable score string for any supported sport. */
export function scoreLabel(sport, score) {
  if (!score) return '—';
  if (sport === 'Football' || sport === 'Hockey') return `${score.goals ?? 0}`;
  if (sport === 'Cricket') return `${score.runs ?? 0}/${score.wickets ?? 0} (${score.overs ?? 0})`;
  if (sport === 'Basketball') return `${score.points ?? 0}`;
  if (sport === 'Badminton' || sport === 'Tennis') return `${score.sets ?? 0}`;
  return `${score.points ?? score.runs ?? 0}`;
}

export function shortScore(sport, score) {
  if (!score) return '—';
  if (sport === 'Football' || sport === 'Hockey') return `${score.goals ?? 0}`;
  if (sport === 'Cricket') return `${score.runs ?? 0}/${score.wickets ?? 0}`;
  if (sport === 'Badminton' || sport === 'Tennis') return `${score.sets ?? 0}`;
  return `${score.points ?? 0}`;
}

export function statusTone(status) {
  switch (status) {
    case 'live':
      return 'badge-live';
    case 'upcoming':
    case 'scheduled':
      return 'badge-upcoming';
    case 'completed':
    case 'sold':
      return 'badge-completed';
    case 'pending':
    case 'paused':
      return 'badge-warn';
    case 'unsold':
    case 'rejected':
    case 'abandoned':
      return 'badge-muted';
    default:
      return 'badge-muted';
  }
}

export function teamColor(team) {
  return team?.color || '#2563eb';
}

export function classNames(...values) {
  return values.filter(Boolean).join(' ');
}
