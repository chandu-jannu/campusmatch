import { AVATAR_MAP } from '../lib/constants';

export default function Avatar({ k = 'sunset', size = 56 }) {
  const a = AVATAR_MAP[k] || AVATAR_MAP.sunset;
  return (
    <div
      className="avatar"
      style={{ width: size, height: size, background: a.gradient, fontSize: size * 0.5 }}
      aria-hidden="true"
    >
      {a.emoji}
    </div>
  );
}
