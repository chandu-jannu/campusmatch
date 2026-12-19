import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import Avatar from '../components/Avatar';
import { timeLabel } from '../lib/constants';

export default function Matches() {
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/matches')
      .then((d) => setMatches(d.matches))
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="msg error center-text">{error}</p>;
  if (!matches) return <p className="muted center-text">Loading…</p>;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Matches</h1>
        <p className="muted">People who liked you back.</p>
      </div>

      {matches.length === 0 ? (
        <div className="empty static">
          <span>💌</span>
          <h3>No matches yet</h3>
          <p className="muted">Keep swiping. When someone likes you back, they will show up here.</p>
          <Link to="/discover" className="btn btn-primary">
            Go discover
          </Link>
        </div>
      ) : (
        <ul className="match-list">
          {matches.map((m, i) => (
            <li key={m.id} className="rise" style={{ '--i': Math.min(i, 8) }}>
              <Link to={`/chat/${m.id}`} className="match-row">
                <Avatar k={m.user.avatar} size={54} />
                <div className="match-info">
                  <div className="match-top">
                    <b>{m.user.name}</b>
                    <span className="muted tiny">{timeLabel(m.lastMessage?.at || m.matchedAt)}</span>
                  </div>
                  <p className={`preview ${m.unread ? 'strong' : ''}`}>{m.lastMessage ? m.lastMessage.body : `New match · ${m.user.branch}`}</p>
                </div>
                {m.unread > 0 && <span className="badge static">{m.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
