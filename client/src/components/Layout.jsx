import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';

const tabs = [
  { to: '/discover', label: 'Discover', icon: '🔥' },
  { to: '/matches', label: 'Matches', icon: '💬' },
  { to: '/profile', label: 'Profile', icon: '🙂' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const inChat = location.pathname.startsWith('/chat');

  useEffect(() => {
    let alive = true;
    const tick = () =>
      api('/matches')
        .then((d) => alive && setUnread(d.matches.reduce((n, m) => n + m.unread, 0)))
        .catch(() => {});
    tick();
    const timer = setInterval(tick, 10000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [location.pathname]);

  return (
    <div className={`shell ${inChat ? 'in-chat' : ''}`}>
      <header className="topbar">
        <Link to="/discover" className="logo">
          <span>💘</span> CampusMatch
        </Link>
        <nav className="nav">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-pill"
                      className="nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="nav-icon">{t.icon}</span>
                  <span className="nav-label">{t.label}</span>
                  {t.to === '/matches' && unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="who">
          <span className="who-college">{user.college}</span>
          <button className="btn btn-ghost small" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main key={location.pathname.startsWith('/chat') ? '/chat' : location.pathname} className="content fade">
        <Outlet />
      </main>
    </div>
  );
}
