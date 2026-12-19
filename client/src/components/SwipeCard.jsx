import { motion, useMotionValue, useTransform } from 'framer-motion';
import { AVATAR_MAP } from '../lib/constants';

const THRESHOLD = 110;
const VELOCITY = 600;

export default function SwipeCard({ card, isTop, onSwipe }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-250, 250], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 140], [0, 1]);
  const passOpacity = useTransform(x, [-140, -30], [1, 0]);
  const a = AVATAR_MAP[card.avatar] || AVATAR_MAP.sunset;

  return (
    <motion.article
      className="swipe-card"
      style={{ x, rotate, zIndex: isTop ? 2 : 1, pointerEvents: isTop ? 'auto' : 'none' }}
      drag={isTop ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={(_, info) => {
        if (info.offset.x > THRESHOLD || info.velocity.x > VELOCITY) onSwipe('like');
        else if (info.offset.x < -THRESHOLD || info.velocity.x < -VELOCITY) onSwipe('pass');
      }}
      initial={{ scale: 0.92, y: 18, opacity: 0 }}
      animate={{ scale: isTop ? 1 : 0.95, y: isTop ? 0 : 14, opacity: 1 }}
      exit={(dir) => ({
        x: dir === 'like' ? 540 : -540,
        opacity: 0,
        transition: { duration: 0.3, ease: 'easeIn' },
      })}
      transition={{ type: 'spring', stiffness: 300, damping: 28 }}
    >
      <div className="swipe-hero" style={{ background: a.gradient }}>
        <motion.span
          className="swipe-emoji"
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          {a.emoji}
        </motion.span>
        <motion.div className="stamp like" style={{ opacity: likeOpacity }}>
          LIKE
        </motion.div>
        <motion.div className="stamp pass" style={{ opacity: passOpacity }}>
          PASS
        </motion.div>
      </div>

      <div className="swipe-body">
        <h2>
          {card.name} <span className="age">{card.age}</span>
        </h2>
        <p className="sub">
          {card.branch} · Year {card.year}
        </p>
        {card.bio && <p className="bio">{card.bio}</p>}
        {card.interests.length > 0 && (
          <div className="chips">
            {card.interests.map((i) => {
              const shared = card.shared.includes(i);
              return (
                <span key={i} className={`chip static ${shared ? 'shared' : ''}`}>
                  {shared ? '✨ ' : ''}
                  {i}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </motion.article>
  );
}
