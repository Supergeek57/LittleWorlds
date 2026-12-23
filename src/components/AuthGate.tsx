import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowRight, Check, Copy, Mail, MapPin, Sparkles } from 'lucide-react';
import logoLockup from '../../assets/logos/logo-lockup-1200.png';
import { getCurrentSession, requestMagicLink, signOut, subscribeToAuthChanges } from '../services/auth';
import { getProfile, saveOnboardingProfile, type OnboardingProfileInput } from '../services/profiles';
import { acceptWorldInvite, createWorld, createWorldInvite, getWorldSnapshot, unlinkCurrentWorld } from '../services/worlds';
import type { AccountProfile, CharacterSpecies, WorldSnapshot } from '../types';

export interface AuthenticatedContext {
  profile: AccountProfile;
  world: WorldSnapshot;
  onSignOut: () => Promise<void>;
  onUnlinkPartner: () => Promise<void>;
}

interface AuthGateProps {
  onContinuePreview: () => void;
  children: (context: AuthenticatedContext) => ReactNode;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export function AuthGate({ children, onContinuePreview }: AuthGateProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [world, setWorld] = useState<WorldSnapshot | null>(null);
  const [accountError, setAccountError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = subscribeToAuthChanges((nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setSessionReady(true);
    });

    getCurrentSession()
      .then((currentSession) => {
        if (!mounted) return;
        setSession(currentSession);
        setSessionReady(true);
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        setAccountError(errorMessage(error));
        setSessionReady(true);
      });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    if (!session) {
      setProfile(null);
      setWorld(null);
      setAccountLoading(false);
      setAccountError('');
      return;
    }

    let cancelled = false;
    setAccountLoading(true);
    setAccountError('');

    Promise.all([getProfile(session.user.id), getWorldSnapshot(session.user.id)])
      .then(([nextProfile, nextWorld]) => {
        if (cancelled) return;
        setProfile(nextProfile);
        setWorld(nextWorld);
      })
      .catch((error: unknown) => {
        if (!cancelled) setAccountError(errorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setAccountLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [retryCount, session?.user.id, sessionReady]);

  async function reloadAccount() {
    if (!session) return;
    setAccountError('');
    try {
      const [nextProfile, nextWorld] = await Promise.all([
        getProfile(session.user.id),
        getWorldSnapshot(session.user.id),
      ]);
      setProfile(nextProfile);
      setWorld(nextWorld);
    } catch (error) {
      setAccountError(errorMessage(error));
    }
  }

  async function handleSaveProfile(input: OnboardingProfileInput) {
    if (!session) return;
    const savedProfile = await saveOnboardingProfile(session.user.id, input);
    setProfile(savedProfile);
  }

  async function handleSignOut() {
    try {
      await signOut();
    } catch (error) {
      setAccountError(errorMessage(error));
    }
  }

  async function handleUnlinkPartner() {
    await unlinkCurrentWorld();
    await reloadAccount();
  }

  if (!sessionReady || accountLoading) return <AuthLoading />;

  if (accountError) {
    return <AuthMessage title="We couldn’t load your account" message={accountError} action="Try again" onAction={() => setRetryCount((count) => count + 1)} />;
  }

  if (!session) return <MagicLinkScreen onContinuePreview={onContinuePreview} />;

  if (!profile || !profile.onboarding_completed_at) {
    return (
      <ProfileSetupScreen
        email={session.user.email ?? ''}
        profile={profile}
        onSave={handleSaveProfile}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!world || world.members.length < 2) {
    return <PairingScreen world={world} onRefresh={reloadAccount} onSignOut={handleSignOut} />;
  }

  return children({ profile, world, onSignOut: handleSignOut, onUnlinkPartner: handleUnlinkPartner });
}

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-shell">
      <a className="auth-brand" href="/" aria-label="Little Worlds home">
        <img src={logoLockup} alt="Little Worlds" />
      </a>
      {children}
      <p className="auth-footer">A little place for the people who matter.</p>
    </main>
  );
}

function MagicLinkScreen({ onContinuePreview }: { onContinuePreview: () => void }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await requestMagicLink(email);
      setSentTo(email.trim());
    } catch (sendError) {
      setError(errorMessage(sendError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <section className="auth-card">
        <span className="auth-icon"><Mail size={24} /></span>
        {sentTo ? (
          <div className="auth-success" aria-live="polite">
            <p className="auth-eyebrow">CHECK YOUR INBOX</p>
            <h1>Your link is on its way.</h1>
            <p>We sent a sign-in link to <strong>{sentTo}</strong>. Open it on this device to continue.</p>
            <button className="auth-secondary-button" type="button" onClick={() => setSentTo('')}>Use a different email</button>
          </div>
        ) : (
          <>
            <p className="auth-eyebrow">YOUR LITTLE WORLD AWAITS</p>
            <h1>Come on in</h1>
            <p className="auth-description">Sign in with a one-time email link. No password to remember.</p>
            <form className="auth-form" onSubmit={handleSubmit}>
              <label htmlFor="sign-in-email">Email address</label>
              <input
                id="sign-in-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="auth-primary-button" type="submit" disabled={busy}>
                {busy ? 'Sending link…' : 'Send me a sign-in link'} <ArrowRight size={17} />
              </button>
            </form>
          </>
        )}
        <div className="auth-preview-action">
          <div className="auth-divider"><span /> or <span /></div>
          <button className="auth-secondary-button" type="button" onClick={onContinuePreview}>Explore preview</button>
          <p>Preview uses sample data on this device and does not save to your account.</p>
        </div>
      </section>
    </AuthShell>
  );
}

function ProfileSetupScreen({
  email,
  profile,
  onSave,
  onSignOut,
}: {
  email: string;
  profile: AccountProfile | null;
  onSave: (input: OnboardingProfileInput) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(profile?.display_name || email.split('@')[0] || '');
  const [species, setSpecies] = useState<CharacterSpecies>(profile?.character_species ?? 'cat');
  const [timeZone, setTimeZone] = useState(profile?.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC');
  const [morningTime, setMorningTime] = useState(profile?.morning_time?.slice(0, 5) ?? '08:00');
  const [bedtime, setBedtime] = useState(profile?.bedtime?.slice(0, 5) ?? '21:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    try {
      new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    } catch {
      setError('Enter a valid time zone, such as America/Los_Angeles.');
      return;
    }

    setBusy(true);
    try {
      await onSave({ displayName, species, timeZone, morningTime, bedtime });
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <section className="auth-card setup-card">
        <span className="auth-icon"><Sparkles size={24} /></span>
        <p className="auth-eyebrow">MAKE YOURSELF AT HOME</p>
        <h1>A few little details</h1>
        <p className="auth-description">These settings belong to you and help us time your moments.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="profile-name">What should we call you?</label>
          <input id="profile-name" required maxLength={60} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />

          <span className="auth-field-label">Choose your character</span>
          <div className="species-picker" role="group" aria-label="Choose your character">
            {(['cat', 'corgi'] as const).map((choice) => (
              <button className={`species-choice ${species === choice ? 'is-selected' : ''}`} type="button" key={choice} aria-pressed={species === choice} onClick={() => setSpecies(choice)}>
                <Sparkles size={17} aria-hidden="true" /><strong>{choice === 'cat' ? 'Cat' : 'Corgi'}</strong>
              </button>
            ))}
          </div>

          <label htmlFor="profile-time-zone"><MapPin size={14} /> Your time zone</label>
          <input id="profile-time-zone" required value={timeZone} onChange={(event) => setTimeZone(event.target.value)} placeholder="America/Los_Angeles" />
          <p className="auth-field-hint">Use an IANA name so daylight saving changes are handled correctly.</p>

          <div className="auth-time-grid">
            <label htmlFor="morning-time">Morning prompt<input id="morning-time" type="time" required value={morningTime} onChange={(event) => setMorningTime(event.target.value)} /></label>
            <label htmlFor="bedtime-time">Bedtime<input id="bedtime-time" type="time" required value={bedtime} onChange={(event) => setBedtime(event.target.value)} /></label>
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-primary-button" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Continue'} <ArrowRight size={17} />
          </button>
        </form>
        <button className="auth-text-button" type="button" onClick={() => void onSignOut()}>Sign out</button>
      </section>
    </AuthShell>
  );
}

function PairingScreen({
  world,
  onRefresh,
  onSignOut,
}: {
  world: WorldSnapshot | null;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [inviteCode, setInviteCode] = useState('');
  const [friendCode, setFriendCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  async function handleCreateInvite() {
    setBusy(true);
    setError('');
    try {
      const worldId = world?.id ?? await createWorld();
      const nextCode = await createWorldInvite(worldId);
      setInviteCode(nextCode);
      await onRefresh();
    } catch (createError) {
      setError(errorMessage(createError));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAcceptInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await acceptWorldInvite(friendCode);
      await onRefresh();
    } catch (acceptError) {
      setError(errorMessage(acceptError));
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
    } catch {
      setError('Copy was unavailable. Select the code and copy it manually.');
    }
  }

  return (
    <AuthShell>
      <section className="auth-card pairing-card">
        <span className="auth-icon"><Sparkles size={24} /></span>
        <p className="auth-eyebrow">JUST THE TWO OF YOU</p>
        <h1>{world ? 'Invite your person' : 'Start your shared world'}</h1>
        <p className="auth-description">Create a Cloudberry Island and share a one-time friend code, or enter the code your person sent you.</p>

        {world ? (
          <div className="invite-create-panel">
            <div className="invite-world-label"><span className="online-dot" /> {world.name}</div>
            {inviteCode ? (
              <div className="invite-code-wrap">
                <label htmlFor="generated-friend-code">Your friend code · expires in 7 days</label>
                <div className="invite-code-field">
                  <input id="generated-friend-code" value={inviteCode} readOnly />
                  <button type="button" aria-label="Copy friend code" onClick={() => void handleCopyCode()}><Copy size={17} /></button>
                </div>
                {copied && <p className="auth-success-note"><Check size={14} /> Code copied</p>}
              </div>
            ) : (
              <button className="auth-primary-button" type="button" onClick={() => void handleCreateInvite()} disabled={busy}>
                {busy ? 'Creating code…' : 'Create a friend code'} <ArrowRight size={17} />
              </button>
            )}
            <button className="auth-secondary-button" type="button" onClick={() => void onRefresh()}>I’ve shared it · Check connection</button>
          </div>
        ) : (
          <button className="auth-primary-button" type="button" onClick={() => void handleCreateInvite()} disabled={busy}>
            {busy ? 'Creating your island…' : 'Create Cloudberry Island'} <ArrowRight size={17} />
          </button>
        )}

        {!world && (
          <form className="auth-form friend-code-form" onSubmit={handleAcceptInvite}>
            <div className="auth-divider"><span /> or <span /></div>
            <label htmlFor="friend-code">Have a friend code?</label>
            <input id="friend-code" value={friendCode} onChange={(event) => setFriendCode(event.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" required placeholder="Paste their code" />
            <button className="auth-secondary-button" type="submit" disabled={busy}>Join their world</button>
          </form>
        )}

        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-text-button" type="button" onClick={() => void onSignOut()}>Sign out</button>
      </section>
    </AuthShell>
  );
}

function AuthLoading() {
  return <AuthShell><section className="auth-card auth-loading" aria-live="polite"><span className="auth-icon"><Sparkles size={24} /></span><p>Opening your little world…</p></section></AuthShell>;
}

function AuthMessage({ title, message, action, onAction }: { title: string; message: string; action: string; onAction: () => void }) {
  return (
    <AuthShell>
      <section className="auth-card">
        <span className="auth-icon"><Mail size={24} /></span>
        <h1>{title}</h1>
        <p className="auth-description" role="alert">{message}</p>
        <button className="auth-primary-button" type="button" onClick={onAction}>{action} <ArrowRight size={17} /></button>
      </section>
    </AuthShell>
  );
}
