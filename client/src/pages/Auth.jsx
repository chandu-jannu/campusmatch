import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import Seg from '../components/Seg';

export default function Auth() {
  const { user, loading, signup, login, verify, resend } = useAuth();
  const [params] = useSearchParams();
  const nav = useNavigate();

  const [mode, setMode] = useState(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [step, setStep] = useState('form'); // form | verify
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState('');
  const [college, setCollege] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/discover" replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const run = async (fn) => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
      if (e.data?.needsVerification) setStep('verify');
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (mode === 'signup') {
        const r = await signup(form);
        setCollege(r.college);
        setDevCode(r.devCode || '');
        setStep('verify');
      } else {
        await login(form.email, form.password);
        nav('/discover');
      }
    });
  };

  const submitCode = (e) => {
    e.preventDefault();
    run(async () => {
      await verify(form.email, code);
      nav('/profile');
    });
  };

  const sendAgain = () =>
    run(async () => {
      const r = await resend(form.email);
      setDevCode(r.devCode || '');
      setInfo('A new code is on its way.');
    });

  return (
    <div className="auth-page">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="auth-card fade">
        <Link to="/" className="logo center">
          <span>💘</span> CampusMatch
        </Link>

        {step === 'form' ? (
            <form key="form" className="fade" onSubmit={submit}>
              <Seg
                id="auth"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setError('');
                }}
                options={[
                  { value: 'login', label: 'Log in' },
                  { value: 'signup', label: 'Sign up' },
                ]}
              />

              {mode === 'signup' && (
                <label key="name" className="field fade">
                    <span>First name</span>
                    <input value={form.name} onChange={set('name')} required minLength={2} maxLength={40} autoComplete="given-name" placeholder="Riya" />
                                  </label>
              )}

              <label className="field">
                <span>College email</span>
                <input type="email" value={form.email} onChange={set('email')} required autoComplete="email" placeholder="you@yourcollege.edu" />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                />
              </label>

              <Feedback error={error} />
              <button className="btn btn-primary block" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}
              </button>
              {mode === 'signup' && <p className="hint">Personal emails (Gmail, Yahoo…) are not accepted. We match you with people on the same college domain.</p>}
            </form>
          ) : (
            <form key="verify" className="fade" onSubmit={submitCode}>
              <h2 className="auth-title">Check your inbox</h2>
              <p className="hint left">
                We sent a 6-digit code to <b>{form.email}</b>
                {college && <> to confirm you belong to <b>{college}</b>.</>}
              </p>
              {devCode && (
                <div className="dev-note">
                  Dev mode: no email is sent. Your code is <b>{devCode}</b>
                </div>
              )}
              <label className="field">
                <span>Verification code</span>
                <input className="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" required />
              </label>
              <Feedback error={error} info={info} />
              <button className="btn btn-primary block" disabled={busy || code.length !== 6}>
                {busy ? 'Verifying…' : 'Verify and continue'}
              </button>
              <div className="row-links">
                <button type="button" className="link" onClick={sendAgain} disabled={busy}>
                  Resend code
                </button>
                <button type="button" className="link" onClick={() => setStep('form')}>
                  Back
                </button>
              </div>
            </form>
          )}
      </div>
    </div>
  );
}

function Feedback({ error, info }) {
  if (!error && !info) return null;
  return (
    <p key={error || info} className={`${error ? 'msg error' : 'msg ok'} fade`} role={error ? 'alert' : 'status'}>
      {error || info}
    </p>
  );
}
