import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../lib/api';
import SwipeCard from '../components/SwipeCard';
import MatchModal from '../components/MatchModal';

export default function Discover() {
  const [cards, setCards] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [match, setMatch] = useState(null);
  const [myAvatar, setMyAvatar] = useState('sunset');
  const [dir, setDir] = useState('like');
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      const d = await api('/discover');
      setCards(d.cards);
      setStatus('ready');
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
    api('/profile').then((d) => d.profile && setMyAvatar(d.profile.avatar)).catch(() => {});
  }, [load]);

  const swipe = async (action) => {
    const top = cards[0];
    if (!top || busy.current) return;
    busy.current = true;
    setSending(true);
    setError('');
    setDir(action);
    setCards((c) => c.slice(1));
    try {
      const r = await api('/swipes', { method: 'POST', body: { toId: top.id, action } });
      if (r.matched) setMatch(r.match);
    } catch (e) {
      setCards((c) => [top, ...c]);
      setError(e.message);
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  // Reload when the deck runs out, but only after the last swipe has been saved,
  // otherwise the server could hand the same person back again.
  useEffect(() => {
    if (status === 'ready' && cards.length === 0 && !sending) load();
  }, [cards.length, sending, status, load]);

  useEffect(() => {
    const onKey = (e) => {
      if (match) return;
      if (e.key === 'ArrowRight') swipe('like');
      if (e.key === 'ArrowLeft') swipe('pass');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (status === 'loading') return <p className="muted center-text">Finding people on your campus…</p>;
  if (status === 'error' && cards.length === 0) return <p className="msg error center-text">{error}</p>;

  const visible = cards.slice(0, 2);

  return (
    <div className="page discover">
      {error && <p className="msg error" role="alert">{error}</p>}
      <div className="deck">
        <AnimatePresence custom={dir}>
          {visible
            .map((c, i) => <SwipeCard key={c.id} card={c} isTop={i === 0} onSwipe={swipe} />)
            .reverse()}
        </AnimatePresence>

        {cards.length === 0 && (
          <motion.div className="empty" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
            <motion.span animate={{ rotate: [0, 12, -12, 0] }} transition={{ duration: 2.4, repeat: Infinity }}>
              🎓
            </motion.span>
            <h3>You're all caught up</h3>
            <p className="muted">No more people right now. New students join every day, so check back soon.</p>
            <button className="btn btn-ghost" onClick={load}>
              Refresh
            </button>
          </motion.div>
        )}
      </div>

      {cards.length > 0 && (
        <div className="actions">
          <motion.button className="round pass" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }} onClick={() => swipe('pass')} aria-label="Pass">
            ✕
          </motion.button>
          <motion.button className="round like" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }} onClick={() => swipe('like')} aria-label="Like">
            ♥
          </motion.button>
        </div>
      )}
      {cards.length > 0 && <p className="hint">Drag the card, or use the ← → keys</p>}

      <AnimatePresence>{match && <MatchModal match={match} myAvatar={myAvatar} onClose={() => setMatch(null)} />}</AnimatePresence>
    </div>
  );
}
