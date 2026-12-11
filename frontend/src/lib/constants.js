export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const SPORTS = ['Cricket'];

export const MATCH_STATUSES = ['upcoming', 'live', 'completed', 'abandoned'];
export const PLAYER_STATUSES = ['pending', 'available', 'sold', 'unsold', 'rejected'];

export const POSITIONS_BY_SPORT = {
  Cricket: ['Batsman', 'Bowler', 'All-rounder', 'Wicket-keeper'],
};

export const ROLE_LABELS = { admin: 'Administrator', manager: 'Team Manager', player: 'Player' };
