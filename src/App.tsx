import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Flame,
  Heart,
  Clock3,
  House,
  ListChecks,
  LogOut,
  Mail,
  Map,
  MapPin,
  Menu,
  Moon,
  Palette,
  Plus,
  Settings2,
  Sparkles,
  Sun,
  Sunset,
  Info,
  Vote,
  X,
} from 'lucide-react';
import logoLockup from '../assets/logos/logo-lockup-1200.png';
import mailboxImage from '../assets/foreground/mailbox.png';
import betterTogetherArt from '../assets/logos/better-together-640.png';
import { participants as initialParticipants } from './data';
import { Character } from './components/Character';
import { AuthGate, type AuthenticatedContext } from './components/AuthGate';
import { AccountSettingsDialog } from './components/AccountSettingsDialog';
import { CharacterCustomizationDialog } from './components/CharacterCustomizationDialog';
import { IslandScene } from './components/IslandScene';
import { JournalPage as LiveJournalPage } from './components/JournalPage';
import { MomentsPage as LiveMomentsPage } from './components/MomentsPage';
import { PollsPage as LivePollsPage } from './components/PollsPage';
import { PushNotificationsControl } from './components/PushNotificationsControl';
import { QuestsPage } from './components/QuestsPage';
import { StatusDialog } from './components/StatusDialog';
import { isSupabaseConfigured } from './lib/supabase';
import { formatSchedule, getIslandAmbience, getParticipantStatus, isDaytimeAt, isScheduleActive } from './services/participantStatus';
import { saveParticipantStatus, type AccountSettingsInput } from './services/profiles';
import { listMyMoments, subscribeToMomentChanges } from './services/moments';
import { listUnreadNotifications, markQuestNotificationRead, subscribeToNotifications, type QuestNotification } from './services/quests';
import { getPollOutcome, type PollOutcome } from './services/polls';
import { getWorldStreak, subscribeToWorldStreak, type WorldStreak } from './services/streak';
import { formatPetAndPersonName } from './services/personNames';
import type { AccountProfile, CharacterSpecies, IslandAmbience, PageId, ParticipantPreview, WorldMemberProfile, WorldSnapshot } from './types';

const navigation: { id: PageId; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'quests', label: 'Quests', icon: ListChecks },
  { id: 'polls', label: 'Polls', icon: Vote },
  { id: 'moments', label: 'Moments', icon: Mail },
  { id: 'more', label: 'More', icon: Menu },
];

function getInitialPage(): PageId {
  if (typeof window === 'undefined') return 'home';
  const requestedPage = new URLSearchParams(window.location.search).get('screen');
  const validPages: PageId[] = ['home', 'quests', 'polls', 'moments', 'more', 'journal'];
  return validPages.includes(requestedPage as PageId) ? requestedPage as PageId : 'home';
}

function App() {
  const [previewMode, setPreviewMode] = useState(false);

  if (!isSupabaseConfigured()) return <PreviewApp />;
  if (previewMode) {
    return <PreviewApp previewMode onExitPreview={() => setPreviewMode(false)} />;
  }

  return (
    <AuthGate onContinuePreview={() => setPreviewMode(true)}>
      {(context) => <PreviewApp {...context} />}
    </AuthGate>
  );
}

function makePreviewParticipants(profile: AccountProfile, world: WorldSnapshot): ParticipantPreview[] {
  const toParticipant = (member: WorldMemberProfile, relationship: string): ParticipantPreview => ({
    id: member.id,
    displayName: member.display_name,
    relationship,
    species: member.character_species,
    pose: member.character_species === 'cat' ? 'threeQuarter' : 'front',
    timeZone: member.time_zone,
    morningTime: member.morning_time,
    bedtime: member.bedtime,
    status: member.status,
    statusNote: member.status_note,
    schedules: member.schedules,
  });
  const savedSelf = world.members.find((member) => member.id === profile.id);
  const ownProfile: WorldMemberProfile = {
    id: profile.id,
    display_name: profile.display_name,
    first_name: profile.first_name,
    character_species: profile.character_species,
    time_zone: profile.time_zone,
    morning_time: profile.morning_time,
    bedtime: profile.bedtime,
    status: profile.status,
    status_note: profile.status_note,
    schedules: savedSelf?.schedules ?? [],
  };
  const partner = world.members.find((member) => member.id !== profile.id);

  return [
    toParticipant(ownProfile, 'You'),
    ...(partner ? [toParticipant(partner, partner.first_name || 'Your person')] : []),
  ];
}

function PreviewApp({
  profile,
  world,
  email,
  onSignOut,
  onUnlinkPartner,
  onSaveAccountSettings,
  onSaveCharacterSpecies,
  onChangeAccountEmail,
  onRenameWorld,
  previewMode = false,
  onExitPreview,
}: Partial<AuthenticatedContext> & { previewMode?: boolean; onExitPreview?: () => void } = {}) {
  const [page, setPage] = useState<PageId>(getInitialPage);
  const [participants, setParticipants] = useState(() => (
    profile && world ? makePreviewParticipants(profile, world) : initialParticipants
  ));
  const [editingParticipantId, setEditingParticipantId] = useState<string | null>(null);
  const [viewingPartnerId, setViewingPartnerId] = useState<string | null>(null);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [celebrationActive, setCelebrationActive] = useState(false);
  const [pollOutcome, setPollOutcome] = useState<{ pollId: string; outcome: PollOutcome } | null>(null);
  const [pollReactionActive, setPollReactionActive] = useState(false);
  const [questToast, setQuestToast] = useState<QuestNotification | null>(null);
  const [questNotificationRevision, setQuestNotificationRevision] = useState(0);
  const [unreadMomentCount, setUnreadMomentCount] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const lastCelebrationKey = useRef(0);
  const handledQuestNotifications = useRef(new Set<string>());

  useEffect(() => {
    if (profile && world) setParticipants(makePreviewParticipants(profile, world));
  }, [profile, world]);

  useEffect(() => {
    if (!profile) {
      setUnreadMomentCount(0);
      return;
    }

    let active = true;
    const refresh = async () => {
      try {
        const moments = await listMyMoments(profile.id);
        if (active) setUnreadMomentCount(moments.filter((moment) => moment.recipient_id === profile.id && moment.delivered_at && !moment.read_at).length);
      } catch {
        if (active) setUnreadMomentCount(0);
      }
    };

    void refresh();
    const unsubscribe = subscribeToMomentChanges(profile.id, () => { void refresh(); });
    return () => { active = false; unsubscribe(); };
  }, [profile?.id]);

  useEffect(() => {
    if (page !== 'home' || celebrationKey === 0 || celebrationKey === lastCelebrationKey.current) return;

    lastCelebrationKey.current = celebrationKey;
    setCelebrationActive(true);
  }, [celebrationKey, page]);

  useEffect(() => {
    if (!celebrationActive) return;

    const timeoutId = window.setTimeout(() => setCelebrationActive(false), 2400);
    return () => window.clearTimeout(timeoutId);
  }, [celebrationActive, celebrationKey]);

  useEffect(() => {
    if (!pollOutcome) return;

    setPollReactionActive(true);
    const timeoutId = window.setTimeout(() => setPollReactionActive(false), 2600);
    return () => window.clearTimeout(timeoutId);
  }, [pollOutcome]);

  useEffect(() => {
    if (!profile || !world) return;

    let active = true;
    const handleNotification = (notification: QuestNotification) => {
      if (notification.world_id && notification.world_id !== world.id) return;
      if (handledQuestNotifications.current.has(notification.id)) return;
      handledQuestNotifications.current.add(notification.id);
      setQuestToast(notification);
      if (notification.kind === 'quest') setQuestNotificationRevision((revision) => revision + 1);
      if (notification.kind === 'quest' && notification.payload?.event === 'quest_completed') {
        setCelebrationKey((key) => key + 1);
      }
      if (notification.kind === 'poll' && notification.payload?.event === 'poll_completed' && notification.payload.poll_id) {
        const pollId = notification.payload.poll_id;
        void getPollOutcome(pollId)
          .then((outcome) => { if (outcome) setPollOutcome({ pollId, outcome }); })
          .catch(() => undefined);
      }
      void markQuestNotificationRead(notification.id).catch(() => undefined);
    };

    listUnreadNotifications(profile.id, world.id)
      .then((unreadNotifications) => {
        if (!active || unreadNotifications.length === 0) return;
        unreadNotifications.forEach((notification) => handledQuestNotifications.current.add(notification.id));
        setQuestToast(unreadNotifications[0]);
        if (unreadNotifications.some((notification) => notification.kind === 'quest')) {
          setQuestNotificationRevision((revision) => revision + 1);
        }
        if (unreadNotifications.some((notification) => notification.kind === 'quest' && notification.payload?.event === 'quest_completed')) {
          setCelebrationKey((key) => key + 1);
        }
        const completedPollNotification = unreadNotifications.find((notification) => (
          notification.kind === 'poll'
          && notification.payload?.event === 'poll_completed'
          && notification.payload.poll_id
        ));
        if (completedPollNotification?.payload.poll_id) {
          const pollId = completedPollNotification.payload.poll_id;
          void getPollOutcome(pollId)
            .then((outcome) => { if (outcome) setPollOutcome({ pollId, outcome }); })
            .catch(() => undefined);
        }
        void Promise.all(unreadNotifications.map(({ id }) => markQuestNotificationRead(id))).catch(() => undefined);
      })
      .catch(() => undefined);

    const unsubscribe = subscribeToNotifications(profile.id, handleNotification);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [profile?.id, world?.id]);

  useEffect(() => {
    if (!questToast) return;
    const timeoutId = window.setTimeout(() => setQuestToast(null), 9000);
    return () => window.clearTimeout(timeoutId);
  }, [questToast?.id]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const ambience = getIslandAmbience(participants.map(({ timeZone }) => timeZone), now);
  const editingParticipant = participants.find(({ id }) => id === editingParticipantId);
  const selfParticipant = participants.find((participant) => participant.relationship === 'You');
  const previewLabel = profile ? '' : previewMode ? 'PREVIEW MODE' : 'LOCAL PREVIEW';

  async function saveParticipant(updatedParticipant: ParticipantPreview) {
    if (profile && updatedParticipant.relationship === 'You') {
      await saveParticipantStatus({
        status: updatedParticipant.status,
        statusNote: updatedParticipant.statusNote,
        schedules: updatedParticipant.schedules,
      });
    }

    setParticipants((currentParticipants) => currentParticipants.map((participant) => (
      participant.id === updatedParticipant.id ? updatedParticipant : participant
    )));
    setEditingParticipantId(null);
  }

  return (
    <div className="app-shell min-h-svh">
      <aside className="sidebar">
        <a className="wordmark" href="#home" onClick={(event) => { event.preventDefault(); setPage('home'); }}>
          <img className="wordmark-lockup" src={logoLockup} alt="Little Worlds home" />
        </a>
        <Navigation page={page} onNavigate={setPage} />
        <div className="sidebar-footer">
          <img className="sidebar-mantra" src={betterTogetherArt} alt="Better together" />
          {previewLabel && <span className="sidebar-status"><span className="online-dot" /> {previewLabel}</span>}
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <a className="wordmark mobile-wordmark" href="#home" onClick={(event) => { event.preventDefault(); setPage('home'); }}>
            <img className="wordmark-lockup" src={logoLockup} alt="Little Worlds home" />
          </a>
          {previewLabel && <span className="preview-label"><span />{previewLabel}</span>}
          <button className="profile-button" type="button" aria-label={`Open profile settings${selfParticipant ? ` for ${selfParticipant.displayName}` : ''}`} onClick={() => setPage('more')}>
            <span className="profile-pet-frame">
              {selfParticipant
                ? <Character species={selfParticipant.species} pose="front" label="" className="profile-pet" />
                : <span>{(profile?.first_name || profile?.display_name || 'M').slice(0, 1).toUpperCase()}</span>}
            </span>
            <span className="profile-online" />
          </button>
        </header>

        <main className="page-content">
          {page === 'home' && (
            <HomePage
              participants={participants}
              welcomeName={profile?.first_name?.trim() || participants.find((participant) => participant.relationship === 'You')?.displayName || 'friend'}
              worldName={world?.name}
              worldId={world?.id}
              now={now}
              ambience={ambience}
              celebrationActive={celebrationActive}
              pollReaction={pollReactionActive ? pollOutcome?.outcome ?? null : null}
              unreadMomentCount={unreadMomentCount}
              onEditStatus={setEditingParticipantId}
              onViewPartner={setViewingPartnerId}
              onOpenMoments={() => setPage('moments')}
            />
          )}
          {page === 'quests' && <QuestsPage profile={profile} world={world} now={now} notificationRevision={questNotificationRevision} onQuestCompleted={() => setCelebrationKey((key) => key + 1)} />}
          {page === 'polls' && <LivePollsPage profile={profile} world={world} pollOutcome={pollReactionActive ? pollOutcome : null} />}
          {page === 'moments' && <LiveMomentsPage profile={profile} world={world} onOpenJournal={() => setPage('journal')} />}
          {page === 'more' && <MorePage profile={profile} world={world} email={email ?? ''} onSaveAccountSettings={onSaveAccountSettings} onSaveCharacterSpecies={onSaveCharacterSpecies} onChangeAccountEmail={onChangeAccountEmail} onRenameWorld={onRenameWorld} onOpenJournal={() => setPage('journal')} onSignOut={onSignOut} onUnlinkPartner={onUnlinkPartner} onExitPreview={onExitPreview} />}
          {page === 'journal' && <LiveJournalPage profile={profile} world={world} onBack={() => setPage('more')} />}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Main navigation">
        <Navigation page={page} onNavigate={setPage} />
      </nav>

      {questToast && (
        <aside className="quest-toast" role="status" aria-live="polite">
          <div className="quest-toast-copy"><strong>{questToast.title}</strong><p>{questToast.body}</p></div>
          <button type="button" className="quest-toast-open" onClick={() => { setQuestToast(null); setPage(questToast.kind === 'moment' ? 'moments' : questToast.kind === 'poll' ? 'polls' : 'quests'); }}>
            {questToast.kind === 'moment' ? 'Open moments' : questToast.kind === 'poll' ? 'Open polls' : 'Open quests'}
          </button>
          <button type="button" className="quest-toast-close" aria-label="Dismiss notification" onClick={() => setQuestToast(null)}>×</button>
        </aside>
      )}

      {editingParticipant && (
        <StatusDialog
          key={editingParticipant.id}
          participant={editingParticipant}
          persisted={Boolean(profile)}
          onClose={() => setEditingParticipantId(null)}
          onSave={saveParticipant}
        />
      )}
      {participants.find((participant) => participant.id === viewingPartnerId) && (
        <PartnerStatusDialog
          participant={participants.find((participant) => participant.id === viewingPartnerId)!}
          now={now}
          onClose={() => setViewingPartnerId(null)}
        />
      )}
    </div>
  );
}

interface NavigationProps {
  page: PageId;
  onNavigate: (page: PageId) => void;
}

function Navigation({ page, onNavigate }: NavigationProps) {
  const activePage = page === 'journal' ? 'more' : page;

  return (
    <div className="nav-items">
      {navigation.map(({ id, label, icon: Icon }) => (
        <button
          className={`nav-item ${activePage === id ? 'is-active' : ''}`}
          key={id}
          type="button"
          onClick={() => onNavigate(id)}
          aria-current={activePage === id ? 'page' : undefined}
        >
          <Icon size={19} strokeWidth={activePage === id ? 2.2 : 1.8} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

interface HomePageProps {
  participants: ParticipantPreview[];
  welcomeName: string;
  worldName?: string;
  worldId?: string;
  now: Date;
  ambience: IslandAmbience;
  celebrationActive: boolean;
  pollReaction: PollOutcome | null;
  unreadMomentCount: number;
  onEditStatus: (participantId: string) => void;
  onViewPartner: (participantId: string) => void;
  onOpenMoments: () => void;
}

function HomePage({ participants, welcomeName, worldName, worldId, now, ambience, celebrationActive, pollReaction, unreadMomentCount, onEditStatus, onViewPartner, onOpenMoments }: HomePageProps) {
  const [worldStreak, setWorldStreak] = useState<WorldStreak | null>(null);
  const [streakLoading, setStreakLoading] = useState(Boolean(worldId));
  const [streakUnavailable, setStreakUnavailable] = useState(false);
  const utcDate = now.toISOString().slice(0, 10);
  const you = participants.find((participant) => participant.relationship === 'You');
  const partner = participants.find((participant) => participant.relationship !== 'You');
  const youHasDay = you ? isDaytimeAt(you.timeZone, now) : false;
  const partnerHasDay = partner ? isDaytimeAt(partner.timeZone, now) : youHasDay;
  const AmbienceIcon = youHasDay === partnerHasDay ? (youHasDay ? Sun : Moon) : Sunset;
  const ambienceLabel = youHasDay === partnerHasDay
    ? `${youHasDay ? 'Day' : 'Night'} for everyone`
    : youHasDay
      ? `Day for you + night for ${partner?.displayName ?? 'your person'}`
      : `Night for you + day for ${partner?.displayName ?? 'your person'}`;

  useEffect(() => {
    if (!worldId) {
      setWorldStreak(null);
      setStreakLoading(false);
      setStreakUnavailable(false);
      return;
    }

    let active = true;
    const refresh = async () => {
      try {
        const nextStreak = await getWorldStreak(worldId);
        if (active) {
          setWorldStreak(nextStreak);
          setStreakUnavailable(false);
        }
      } catch {
        if (active) setStreakUnavailable(true);
      } finally {
        if (active) setStreakLoading(false);
      }
    };

    setStreakLoading(true);
    void refresh();
    const unsubscribe = subscribeToWorldStreak(worldId, () => { void refresh(); });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [worldId, utcDate]);

  const todayIndex = (now.getUTCDay() + 6) % 7;
  const weekActivity = worldStreak?.activityWeek ?? Array.from({ length: 7 }, () => false);

  return (
    <div className="home-page">
      <section className="home-heading">
        <div className="welcome-copy">
          <h1>Welcome home, {welcomeName}!</h1>
          <p className="home-subtitle">No matter where you are, your person is always here.</p>
        </div>
      </section>

      <div className="home-grid">
        <section className="scene-wrap" aria-label="Your shared island">
          <div className="scene-heading">
            <span className="location-pill"><MapPin size={14} /> {worldName || 'Cloudberry Island'}</span>
          </div>
          <span className="scene-map-mark" aria-hidden="true"><Map size={19} /></span>
          <IslandScene
            participants={participants}
            ambience={ambience}
            now={now}
            celebrationActive={celebrationActive}
            pollReaction={pollReaction}
            hasUnreadMoments={unreadMomentCount > 0}
            onEditStatus={onEditStatus}
            onViewPartner={onViewPartner}
            onOpenMoments={onOpenMoments}
          />
          <div className="scene-caption">
              <span className="weather-pill"><AmbienceIcon size={15} /> {ambienceLabel}</span>
          </div>
        </section>

        <aside className="home-side-content" aria-label="Island updates">
          <section className="people-panel side-panel">
            <div className="side-panel-heading"><h2>Who's here?</h2><Heart size={21} /></div>
            {participants.map((participant) => {
              const activeSchedule = participant.schedules.find((schedule) => isScheduleActive(schedule, participant.timeZone, now));
              const isScheduled = Boolean(activeSchedule);
              const status = getParticipantStatus(participant, now);
              const statusDetail = activeSchedule
                ? formatSchedule(activeSchedule)
                : participant.statusNote;

              return (
                <div className="person-row-wrap" key={participant.id}>
                  {participant.relationship === 'You' ? (
                    <button
                      className="person-row"
                      type="button"
                      onClick={() => onEditStatus(participant.id)}
                      aria-label={`View and update ${participant.displayName}'s status`}
                    >
                      <PersonStatusContent participant={participant} status={status} statusDetail={statusDetail} isScheduled={Boolean(isScheduled)} now={now} />
                      <ChevronRight size={19} />
                    </button>
                  ) : (
                    <button className="person-row" type="button" onClick={() => onViewPartner(participant.id)} aria-label={`View ${participant.displayName}'s status and daily routine`}>
                      <PersonStatusContent participant={participant} status={status} statusDetail={statusDetail} isScheduled={Boolean(isScheduled)} now={now} />
                      <ChevronRight size={19} />
                    </button>
                  )}
                </div>
              );
            })}
          </section>

          <section className="streak-panel side-panel">
            <div className="streak-heading">
              <span className="flame-icon"><Flame size={25} fill="currentColor" /></span>
              <span>
                <strong>{streakLoading ? '…' : worldId ? `${worldStreak?.currentStreak ?? 0}-day streak` : 'Shared streak'}</strong>
                <small>{streakUnavailable ? 'Streak is unavailable right now' : 'Quests, polls and moments together'}</small>
              </span>
            </div>
            <div className="week-grid" aria-label={`Shared activity this week: ${weekActivity.filter(Boolean).length} days`}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
                <span className="week-day" key={`${day}-${index}`}>
                  <span>{day}</span>
                  <i className={`${weekActivity[index] ? 'is-done' : ''} ${index === todayIndex ? 'is-today' : ''}`.trim()}>
                    {weekActivity[index] ? <Check size={13} /> : index === todayIndex ? <Sparkles size={13} /> : null}
                  </i>
                </span>
              ))}
            </div>
          </section>

          <button className="mailbox-panel" type="button" onClick={onOpenMoments}>
            <span className="mailbox-copy">
              <span className="delivery-label"><i /> {unreadMomentCount > 0 ? `${unreadMomentCount} NEW ${unreadMomentCount === 1 ? 'DELIVERY' : 'DELIVERIES'}` : 'SHARED MAILBOX'}</span>
              <strong>Island mailbox</strong>
              <span className="mailbox-link">Open mailbox <ArrowRight size={15} /></span>
            </span>
            <img src={mailboxImage} alt="" />
          </button>
        </aside>
      </div>
    </div>
  );
}

function PersonStatusContent({
  participant,
  status,
  statusDetail,
  isScheduled,
  now,
}: {
  participant: ParticipantPreview;
  status: string;
  statusDetail: string;
  isScheduled: boolean;
  now: Date;
}) {
  return (
    <>
      <span className={`person-avatar ${participant.species}-avatar`}>
        <Character species={participant.species} pose={participant.pose} label="" />
      </span>
      <span className="person-copy">
        <strong>{participant.displayName} <small>{participant.relationship}</small></strong>
        <span className="person-status-line">
          <i className={`presence-dot ${isScheduled ? 'is-away' : ''}`} />
          <span className="person-status-text">{status}{statusDetail ? ` · ${statusDetail}` : ''}</span>
          <time className="person-local-time" dateTime={now.toISOString()}>{formatLocalClock(participant.timeZone, now)}</time>
        </span>
      </span>
    </>
  );
}

function formatLocalClock(timeZone: string, date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatProfileTime(value: string) {
  const [hour, minute] = value.slice(0, 5).split(':').map(Number);
  const suffix = hour < 12 ? 'am' : 'pm';
  const displayHour = hour % 12 || 12;
  return `${displayHour}${minute ? `:${String(minute).padStart(2, '0')}` : ''}${suffix}`;
}

function PartnerStatusDialog({ participant, now, onClose }: { participant: ParticipantPreview; now: Date; onClose: () => void }) {
  const currentStatus = getParticipantStatus(participant, now);
  const partnerName = formatPetAndPersonName(participant.displayName, participant.relationship);

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="status-dialog partner-status-dialog" role="dialog" aria-modal="true" aria-labelledby="partner-status-title">
        <header className="dialog-heading">
          <div><h2 id="partner-status-title">{partnerName}</h2></div>
          <button className="dialog-close" type="button" aria-label="Close partner details" onClick={onClose}><X size={19} /></button>
        </header>
          <div className="partner-current-time"><Clock3 size={17} /><span><strong>{formatLocalClock(participant.timeZone, now)}</strong><small>local time</small></span></div>
        <section className="partner-routine-section">
          <h3>Current status</h3>
          <p>{currentStatus}{participant.statusNote ? ` · ${participant.statusNote}` : ''}</p>
        </section>
        <section className="partner-routine-section">
          <h3>{partnerName}’s day</h3>
          {participant.schedules.length > 0
            ? participant.schedules.map((schedule, index) => <p key={`${schedule.startTime}-${index}`}><strong>{schedule.status}</strong> · {formatSchedule(schedule)}</p>)
            : <p>No repeating status schedule set.</p>}
          <p><strong>Wake up</strong> · {formatProfileTime(participant.morningTime)}</p>
          <p><strong>Bedtime</strong> · {formatProfileTime(participant.bedtime)}</p>
        </section>
        <p className="timezone-note">Times shown in {participant.timeZone}.</p>
      </section>
    </div>
  );
}

function PageHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: string }) {
  return (
    <header className="page-heading">
      <div><h1>{title}</h1>{subtitle && <p className="page-subtitle">{subtitle}</p>}</div>
      {action && <button className="icon-action" type="button" aria-label={action}><Plus size={19} /></button>}
    </header>
  );
}

function MorePage({ profile, world, email, onSaveAccountSettings, onSaveCharacterSpecies, onChangeAccountEmail, onRenameWorld, onOpenJournal, onSignOut, onUnlinkPartner, onExitPreview }: {
  profile?: AccountProfile;
  world?: WorldSnapshot;
  email: string;
  onSaveAccountSettings?: (input: AccountSettingsInput) => Promise<void>;
  onSaveCharacterSpecies?: (species: CharacterSpecies) => Promise<void>;
  onChangeAccountEmail?: (email: string) => Promise<void>;
  onRenameWorld?: (name: string) => Promise<void>;
  onOpenJournal: () => void;
  onSignOut?: () => Promise<void>;
  onUnlinkPartner?: () => Promise<void>;
  onExitPreview?: () => void;
}) {
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkError, setUnlinkError] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customizeCharacterOpen, setCustomizeCharacterOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [islandNameOpen, setIslandNameOpen] = useState(false);
  const [islandName, setIslandName] = useState('');
  const [savingIslandName, setSavingIslandName] = useState(false);
  const [islandNameError, setIslandNameError] = useState('');

  async function handleUnlinkPartner() {
    if (!onUnlinkPartner) return;
    setUnlinking(true);
    setUnlinkError('');
    try {
      await onUnlinkPartner();
    } catch (error) {
      setUnlinkError(error instanceof Error ? error.message : 'Could not unlink this world. Please try again.');
      setUnlinking(false);
    }
  }

  async function handleRenameWorld(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onRenameWorld) return;
    setSavingIslandName(true);
    setIslandNameError('');
    try {
      await onRenameWorld(islandName);
      setIslandNameOpen(false);
    } catch (error) {
      setIslandNameError(error instanceof Error ? error.message : 'Could not update your island name.');
    } finally {
      setSavingIslandName(false);
    }
  }

  return (
    <div className="standard-page more-page">
      <PageHeading title="More" subtitle="Make Little Worlds your own." />
      <button className="journal-entry-link more-journal-link" type="button" onClick={onOpenJournal}><span className="journal-icon"><BookOpen size={22} /></span><span><strong>Memory Journal</strong><small>Our story, together</small></span><ChevronRight size={19} /></button>
      {onSignOut && <PushNotificationsControl />}
      <div className="more-tile-grid">
        {world && onRenameWorld && <button className="more-tile" type="button" onClick={() => { setIslandName(world.name); setIslandNameError(''); setIslandNameOpen(true); }}><span className="more-tile-icon island-tile-icon"><Map size={25} /></span><strong>Shared island</strong><small>{world.name}</small><ArrowRight size={17} /></button>}
        <button className="more-tile" type="button" disabled={!profile || !onSaveCharacterSpecies} onClick={() => setCustomizeCharacterOpen(true)}><span className="more-tile-icon character-tile-icon"><Palette size={25} /></span><strong>Customize companion</strong><small>Update species and style</small><ArrowRight size={17} /></button>
        <button className="more-tile" type="button" disabled={!profile || !onSaveAccountSettings || !onChangeAccountEmail} onClick={() => setSettingsOpen(true)}><span className="more-tile-icon settings-tile-icon"><Settings2 size={25} /></span><strong>Settings</strong><small>Profile, email and reminders</small><ArrowRight size={17} /></button>
        <button className="more-tile" type="button" onClick={() => setAboutOpen(true)}><span className="more-tile-icon about-tile-icon"><Info size={25} /></span><strong>About Little Worlds</strong><small>Our story and details</small><ArrowRight size={17} /></button>
        {onSignOut && <button className="more-tile" type="button" onClick={() => void onSignOut()}><span className="more-tile-icon logout-tile-icon"><LogOut size={25} /></span><strong>Log out</strong><small>Sign out of your account</small><ArrowRight size={17} /></button>}
      </div>
      {onUnlinkPartner && (
        <button className="unlink-partner-action" type="button" onClick={() => setConfirmUnlink(true)}>
          <span><strong>Unlink from partner</strong><small>Archive this shared world and start fresh</small></span>
          <ChevronRight size={18} />
        </button>
      )}
      {onExitPreview && <p className="preview-disclaimer">Preview activity stays on this device and is not saved to an account.</p>}
      {onExitPreview && <button className="preview-exit-button" type="button" onClick={onExitPreview}>Back to sign in</button>}
      {islandNameOpen && world && onRenameWorld && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingIslandName) setIslandNameOpen(false); }}>
          <section className="feature-dialog" role="dialog" aria-modal="true" aria-labelledby="island-name-title">
            <header className="dialog-heading">
              <div><p className="auth-eyebrow">YOUR SHARED WORLD</p><h2 id="island-name-title">Name your island</h2></div>
              <button className="dialog-close" type="button" aria-label="Close island name editor" disabled={savingIslandName} onClick={() => setIslandNameOpen(false)}><X size={19} /></button>
            </header>
            <form className="auth-form" onSubmit={(event) => void handleRenameWorld(event)}>
              <label htmlFor="shared-island-name">Island name</label>
              <input id="shared-island-name" required maxLength={60} value={islandName} onChange={(event) => setIslandName(event.target.value)} />
              {islandNameError && <p className="auth-error" role="alert">{islandNameError}</p>}
              <button className="auth-primary-button" type="submit" disabled={savingIslandName || !islandName.trim()}>{savingIslandName ? 'Saving…' : 'Save island name'}</button>
            </form>
          </section>
        </div>
      )}
      {aboutOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAboutOpen(false); }}>
          <section className="feature-dialog about-dialog" role="dialog" aria-modal="true" aria-labelledby="about-little-worlds-title">
            <header className="dialog-heading">
              <div><p className="auth-eyebrow">OUR STORY</p><h2 id="about-little-worlds-title">About Little Worlds</h2></div>
              <button className="dialog-close" type="button" aria-label="Close about Little Worlds" onClick={() => setAboutOpen(false)}><X size={19} /></button>
            </header>
            <div className="about-copy">
              <p>Little Worlds is on a mission to make everyday moments more magical for people who live apart. You and your person may live oceans or continents away, but your Little Worlds companions live together on a magical island where anything is possible. Your companions can help you stay connected with fun polls and quests, and Little Moments prompt you to answer a common question that reaches your person at just the right time in their day, even if you’re in different timezones.</p>
              <p>Little Worlds was created by Holland Henderson-Boyer and is dedicated to her moms Amy and Yvonne. Our love shines bright no matter the distance ♥️</p>
            </div>
          </section>
        </div>
      )}
      {settingsOpen && profile && onSaveAccountSettings && onChangeAccountEmail && (
        <AccountSettingsDialog
          profile={profile}
          email={email}
          onClose={() => setSettingsOpen(false)}
          onSaveProfile={onSaveAccountSettings}
          onChangeEmail={onChangeAccountEmail}
        />
      )}
      {customizeCharacterOpen && profile && onSaveCharacterSpecies && (
        <CharacterCustomizationDialog
          profile={profile}
          onClose={() => setCustomizeCharacterOpen(false)}
          onSave={onSaveCharacterSpecies}
        />
      )}
      {confirmUnlink && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !unlinking) setConfirmUnlink(false); }}>
          <section className="unlink-dialog" role="alertdialog" aria-modal="true" aria-labelledby="unlink-title" aria-describedby="unlink-description">
            <p className="auth-eyebrow">A CHANGE OF CHAPTER</p>
            <h2 id="unlink-title">Unlink from your partner?</h2>
            <p id="unlink-description">This archives the shared world for both of you and ends the current pairing. Your old world stays separate; to connect again, one of you can create a new world and invite the other.</p>
            {unlinkError && <p className="auth-error" role="alert">{unlinkError}</p>}
            <div className="unlink-dialog-actions">
              <button className="secondary-action" type="button" disabled={unlinking} onClick={() => setConfirmUnlink(false)}>Keep our world</button>
              <button className="unlink-confirm-button" type="button" disabled={unlinking} onClick={() => void handleUnlinkPartner()}>{unlinking ? 'Archiving…' : 'Archive and unlink'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;