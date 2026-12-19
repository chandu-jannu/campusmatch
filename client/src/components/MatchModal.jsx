import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Avatar from './Avatar';

const COLORS = ['#ff4d79', '#ff9a5a', '#6c4cff', '#ffd166', '#2ec4b6'];

export default function MatchModal({ match, myAvatar, onClose }) {
  const nav = useNavigate();

  const particles = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        const angle = (i / 26) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 110 + Math.random() * 110;
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          size: 6 + Math.random() * 9,
          delay: Math.random() * 0.18,
          color: COLORS[i % COLORS.length],
        };
      }),
    [],
  );

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="match-card"
        initial={{ scale: 0.7, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pair">
          <div className="burst" aria-hidden="true">
            {particles.map((p) => (
              <motion.span
                key={p.id}
                className="particle"
                style={{ width: p.size, height: p.size, background: p.color }}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{ x: p.x, y: p.y, scale: 1, opacity: 0 }}
                transition={{ duration: 1.2, delay: 0.25 + p.delay, ease: 'easeOut' }}
              />
            ))}
          </div>
          <motion.div initial={{ x: -90, rotate: -12 }} animate={{ x: 0, rotate: -6 }} transition={{ type: 'spring', stiffness: 160, damping: 14, delay: 0.1 }}>
            <Avatar k={myAvatar} size={92} />
          </motion.div>
          <motion.span
            className="pair-heart"
            initial={{ scale: 0 }}
            animate={{ scale: [0, 1.6, 1] }}
            transition={{ delay: 0.35, duration: 0.5 }}
          >
            💘
          </motion.span>
          <motion.div initial={{ x: 90, rotate: 12 }} animate={{ x: 0, rotate: 6 }} transition={{ type: 'spring', stiffness: 160, damping: 14, delay: 0.1 }}>
            <Avatar k={match.user.avatar} size={92} />
          </motion.div>
        </div>

        <h2>It's a match!</h2>
        <p>You and {match.user.name} liked each other.</p>

        <div className="modal-actions">
          <button className="btn btn-primary" onClick={() => nav(`/chat/${match.id}`)}>
            Say hello
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Keep swiping
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
