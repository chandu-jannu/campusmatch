export const AVATARS = [
  { key: 'sunset', emoji: '🌅', gradient: 'linear-gradient(135deg,#ff9a8b,#ff6a88)' },
  { key: 'ocean', emoji: '🌊', gradient: 'linear-gradient(135deg,#6dd5ed,#2193b0)' },
  { key: 'forest', emoji: '🌿', gradient: 'linear-gradient(135deg,#8ee08e,#2e8b57)' },
  { key: 'berry', emoji: '🍓', gradient: 'linear-gradient(135deg,#ff7eb3,#c2185b)' },
  { key: 'sky', emoji: '☁️', gradient: 'linear-gradient(135deg,#a1c4fd,#6a8dff)' },
  { key: 'gold', emoji: '✨', gradient: 'linear-gradient(135deg,#f9d976,#f39f86)' },
  { key: 'lilac', emoji: '🦋', gradient: 'linear-gradient(135deg,#d4a5ff,#7b5cff)' },
  { key: 'mint', emoji: '🍃', gradient: 'linear-gradient(135deg,#9be7c4,#38b2ac)' },
];
export const AVATAR_MAP = Object.fromEntries(AVATARS.map((a) => [a.key, a]));

export const INTERESTS = [
  'music', 'books', 'coding', 'movies', 'travel', 'coffee', 'fitness', 'cooking',
  'art', 'photography', 'gaming', 'hiking', 'football', 'cricket', 'chess', 'poetry',
];

export function timeLabel(iso) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
