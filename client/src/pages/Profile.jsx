import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { AVATARS, INTERESTS } from '../lib/constants';
import Seg from '../components/Seg';
import Avatar from '../components/Avatar';

const empty = { age: 20, gender: 'woman', lookingFor: 'men', branch: '', year: 1, bio: '', interests: [], avatar: 'sunset' };

export default function Profile() {
  const { user, hasProfile, refresh, logout } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState(empty);
  const [ready, setReady] = useState(!hasProfile);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletePw, setDeletePw] = useState('');
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!hasProfile) return;
    api('/profile').then((d) => {
      if (d.profile) setForm(d.profile);
      setReady(true);
    });
  }, [hasProfile]);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setSaved(false);
  };
  const toggleInterest = (i) =>
    set('interests', form.interests.includes(i) ? form.interests.filter((x) => x !== i) : form.interests.length < 8 ? [...form.interests, i] : form.interests);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/profile', { method: 'PUT', body: { ...form, age: Number(form.age), year: Number(form.year) } });
      const first = !hasProfile;
      await refresh();
      setSaved(true);
      if (first) nav('/discover');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');
    try {
      await api('/auth/me', { method: 'DELETE', body: { password: deletePw } });
      logout();
      nav('/');
    } catch (err) {
      setDeleteError(err.message);
    }
  };

  if (!ready) return <p className="muted center-text">Loading…</p>;

  return (
    <form className="page profile" onSubmit={submit}>
      <div className="page-head">
        <h1>{hasProfile ? 'Your profile' : `Welcome, ${user.name}!`}</h1>
        <p className="muted">{hasProfile ? `Visible only to people at ${user.college}.` : `Tell ${user.college} a little about yourself.`}</p>
      </div>

      <section className="panel">
        <h3>Pick your vibe</h3>
        <div className="avatar-grid">
          {AVATARS.map((a) => (
            <motion.button type="button" key={a.key} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }} className={`avatar-pick ${form.avatar === a.key ? 'on' : ''}`} onClick={() => set('avatar', a.key)} aria-label={a.key} aria-pressed={form.avatar === a.key}>
              <Avatar k={a.key} size={52} />
            </motion.button>
          ))}
        </div>
      </section>

      <section className="panel grid2">
        <label className="field">
          <span>Age (18+)</span>
          <input type="number" min={18} max={60} value={form.age} onChange={(e) => set('age', e.target.value)} required />
        </label>
        <label className="field">
          <span>Year of study</span>
          <input type="number" min={1} max={8} value={form.year} onChange={(e) => set('year', e.target.value)} required />
        </label>
        <label className="field full">
          <span>Course / branch</span>
          <input value={form.branch} onChange={(e) => set('branch', e.target.value)} placeholder="Computer Science" required maxLength={60} />
        </label>
        <div className="field full">
          <span>I am</span>
          <Seg id="gender" value={form.gender} onChange={(v) => set('gender', v)} options={[{ value: 'woman', label: 'Woman' }, { value: 'man', label: 'Man' }, { value: 'nonbinary', label: 'Non-binary' }]} />
        </div>
        <div className="field full">
          <span>Interested in</span>
          <Seg id="looking" value={form.lookingFor} onChange={(v) => set('lookingFor', v)} options={[{ value: 'men', label: 'Men' }, { value: 'women', label: 'Women' }, { value: 'everyone', label: 'Everyone' }]} />
        </div>
      </section>

      <section className="panel">
        <label className="field">
          <span>
            About you <em className="count">{form.bio.length}/400</em>
          </span>
          <textarea rows={4} maxLength={400} value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="What should people know about you?" />
        </label>
        <div className="field">
          <span>
            Interests <em className="count">{form.interests.length}/8</em>
          </span>
          <div className="chips">
            {INTERESTS.map((i) => (
              <motion.button type="button" key={i} whileTap={{ scale: 0.92 }} className={`chip ${form.interests.includes(i) ? 'on' : ''}`} onClick={() => toggleInterest(i)} aria-pressed={form.interests.includes(i)}>
                {i}
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      <AnimatePresence>
        {error && (
          <motion.p className="msg error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="save-row">
        <button className="btn btn-primary big" disabled={busy}>
          {busy ? 'Saving…' : hasProfile ? 'Save changes' : 'Start meeting people'}
        </button>
        <AnimatePresence>
          {saved && (
            <motion.span className="saved" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
              ✓ Saved
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {hasProfile && (
        <section className="panel danger-zone">
          <h3>Delete account</h3>
          <p className="muted">Permanently removes your profile, matches and messages. This cannot be undone.</p>
          {!deleting ? (
            <button type="button" className="btn btn-ghost small danger-btn" onClick={() => setDeleting(true)}>
              Delete my account
            </button>
          ) : (
            <div className="delete-box">
              <input type="password" value={deletePw} onChange={(e) => setDeletePw(e.target.value)} placeholder="Enter your password to confirm" autoComplete="current-password" />
              {deleteError && <p className="msg error tight">{deleteError}</p>}
              <div className="modal-actions">
                <button type="button" className="btn danger-solid" onClick={deleteAccount} disabled={!deletePw}>
                  Yes, delete everything
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => { setDeleting(false); setDeletePw(''); setDeleteError(''); }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </form>
  );
}
