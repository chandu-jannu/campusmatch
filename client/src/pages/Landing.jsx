import { motion } from 'framer-motion';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

const floaters = [
  { e: '💬', x: '8%', y: '18%', d: 0 },
  { e: '🎓', x: '86%', y: '14%', d: 0.6 },
  { e: '☕', x: '14%', y: '72%', d: 1.1 },
  { e: '📚', x: '82%', y: '68%', d: 0.3 },
  { e: '🎶', x: '48%', y: '8%', d: 0.9 },
];

const steps = [
  { icon: '🎓', title: 'Verify your campus', text: 'Sign up with your college email. Only students from your own college can see you.' },
  { icon: '🔥', title: 'Swipe your campus', text: 'Browse profiles of people on your campus, with shared interests highlighted.' },
  { icon: '💬', title: 'Match, then talk', text: 'Chat opens only when you both like each other. No random messages.' },
];

// Entrance effects are plain CSS (see .rise), so content can never get stuck invisible.
const delay = (i) => ({ '--i': i });

export default function Landing() {
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to="/discover" replace />;

  return (
    <div className="landing">
      <div className="blob b1" />
      <div className="blob b2" />
      {floaters.map((f) => (
        <motion.span
          key={f.e}
          className="floater"
          style={{ left: f.x, top: f.y }}
          animate={{ y: [0, -16, 0], rotate: [0, 8, -8, 0] }}
          transition={{ duration: 5 + f.d * 2, repeat: Infinity, ease: 'easeInOut', delay: f.d }}
        >
          {f.e}
        </motion.span>
      ))}

      <header className="land-nav">
        <span className="logo">
          <span>💘</span> CampusMatch
        </span>
        <Link to="/auth" className="btn btn-ghost small">
          Log in
        </Link>
      </header>

      <section className="hero">
        <span className="pill rise" style={delay(0)}>
          Only your college. Nobody else.
        </span>
        <h1 className="rise" style={delay(1)}>
          Meet someone from <span className="grad">your own campus</span>
        </h1>
        <p className="lead rise" style={delay(2)}>
          A friendlier way for students of the same college to meet, with no mutual friends or awkward introductions needed.
        </p>
        <div className="hero-cta rise" style={delay(3)}>
          <Link to="/auth?mode=signup" className="btn btn-primary big">
            Get started
          </Link>
          <Link to="/auth" className="btn btn-ghost big">
            I have an account
          </Link>
        </div>
      </section>

      <section className="steps">
        {steps.map((s, i) => (
          <div key={s.title} className="step rise" style={delay(4 + i)}>
            <span className="step-num">{i + 1}</span>
            <span className="step-icon">{s.icon}</span>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
        ))}
      </section>

      <footer className="land-foot">Be kind. Be real. Adults (18+) only.</footer>
    </div>
  );
}
