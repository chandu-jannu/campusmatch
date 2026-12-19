import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import Avatar from '../components/Avatar';
import { timeLabel } from '../lib/constants';

export default function Chat() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [other, setOther] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(null); // null | string (reason)
  const lastId = useRef(0);
  const bottom = useRef(null);

  const append = useCallback((incoming) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      return fresh.length ? [...prev, ...fresh] : prev;
    });
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id));
  }, []);

  useEffect(() => {
    let alive = true;
    lastId.current = 0;
    setMessages([]);
    api(`/matches/${id}`)
      .then((d) => alive && setOther(d.match.user))
      .catch((e) => alive && setError(e.message));

    const poll = () =>
      api(`/matches/${id}/messages?after=${lastId.current}`)
        .then((d) => alive && append(d.messages))
        .catch(() => {});
    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [id, append]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      const d = await api(`/matches/${id}/messages`, { method: 'POST', body: { body } });
      append([d.message]);
    } catch (err) {
      setText(body);
      setError(err.message);
    }
  };

  const block = async () => {
    if (!window.confirm(`Block ${other.name}? You will no longer see each other.`)) return;
    await api('/safety/block', { method: 'POST', body: { userId: other.id } });
    nav('/matches');
  };

  const submitReport = async (e) => {
    e.preventDefault();
    try {
      await api('/safety/report', { method: 'POST', body: { userId: other.id, reason: report } });
      nav('/matches');
    } catch (err) {
      setError(err.message);
    }
  };

  if (error && !other) {
    return (
      <div className="page">
        <p className="msg error">{error}</p>
        <Link to="/matches" className="btn btn-ghost">
          Back to matches
        </Link>
      </div>
    );
  }

  return (
    <div className="chat">
      <div className="chat-head">
        <Link to="/matches" className="back" aria-label="Back to matches">
          ←
        </Link>
        {other && <Avatar k={other.avatar} size={42} />}
        <div className="chat-who">
          <b>{other?.name || '…'}</b>
          {other && (
            <span className="muted tiny">
              {other.branch} · Year {other.year}
            </span>
          )}
        </div>
        <div className="menu-wrap">
          <button className="btn btn-ghost small" onClick={() => setMenu((m) => !m)} aria-label="More options">
            ⋯
          </button>
          <AnimatePresence>
            {menu && (
              <motion.div className="menu" initial={{ opacity: 0, y: -6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>
                <button
                  onClick={() => {
                    setMenu(false);
                    setReport('');
                  }}
                >
                  Report
                </button>
                <button className="danger" onClick={block}>
                  Block
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="thread">
        {messages.length === 0 && other && (
          <p className="muted center-text">You matched with {other.name}. Say something nice 👋</p>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m) => {
            const mine = m.senderId === user.id;
            return (
              <motion.div
                key={m.id}
                layout="position"
                className={`bubble ${mine ? 'mine' : 'theirs'}`}
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              >
                <span>{m.body}</span>
                <time>{timeLabel(m.createdAt)}</time>
              </motion.div>
            );
          })}
        </AnimatePresence>
        <div ref={bottom} />
      </div>

      {error && other && <p className="msg error tight">{error}</p>}
      <form className="composer" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message…" maxLength={1000} aria-label="Message" />
        <motion.button className="btn btn-primary" whileTap={{ scale: 0.94 }} disabled={!text.trim()}>
          Send
        </motion.button>
      </form>

      <AnimatePresence>
        {report !== null && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setReport(null)}>
            <motion.form className="match-card left" onSubmit={submitReport} onClick={(e) => e.stopPropagation()} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
              <h3>Report {other?.name}</h3>
              <p className="muted">They will be blocked and removed from your matches. Tell us what happened.</p>
              <textarea rows={4} value={report} onChange={(e) => setReport(e.target.value)} maxLength={500} required minLength={3} autoFocus />
              <div className="modal-actions">
                <button className="btn btn-primary">Submit report</button>
                <button type="button" className="btn btn-ghost" onClick={() => setReport(null)}>
                  Cancel
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
