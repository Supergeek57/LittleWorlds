import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookHeart,
  BookOpen,
  Check,
  ChevronRight,
  Cookie,
  Flame,
  Heart,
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
  Star,
  Sun,
  Sunset,
  Info,
  Vote,
} from 'lucide-react';
import logoLockup from '../assets/logos/logo-lockup-1200.png';
import mailboxImage from '../assets/foreground/mailbox.png';
import betterTogetherArt from '../assets/logos/better-together-640.png';
import { dailyPrompt, bedtimePrompt, journalEntries, participants as initialParticipants, pastPoll, samplePoll } from './data';
import { Character } from './components/Character';
import { AuthGate, type AuthenticatedContext } from './components/AuthGate';
import { IslandScene } from './components/IslandScene';
import { PushNotificationsControl } from './components/PushNotificationsControl';
import { QuestsPage } from './components/QuestsPage';
import { StatusDialog } from './components/StatusDialog';
import { isSupabaseConfigured } from './lib/supabase';
import { formatSchedule, getIslandAmbience, getParticipantStatus, isScheduleActive } from './services/participantStatus';
import { saveParticipantStatus } from './services/profiles';
import { listUnreadNotifications, markQuestNotificationRead, subscribeToNotifications, type QuestNotification } from './services/quests';
import type { AccountProfile, IslandAmbience, PageId, ParticipantPreview, WorldMemberProfile, WorldSnapshot } from './types';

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
    schedule: member.schedule,
  });
  const savedSelf = world.members.find((member) => member.id === profile.id);
  const ownProfile: WorldMemberProfile = {
    id: profile.id,
    display_name: profile.display_name,
    character_species: profile.character_species,
    time_zone: profile.time_zone,
    morning_time: profile.morning_time,
    bedtime: profile.bedtime,
    status: profile.status,
    status_note: profile.status_note,
    schedule: savedSelf?.schedule ?? null,
  };
  const partner = world.members.find((member) => member.id !== profile.id);

  return [
    toParticipant(ownProfile, 'You'),
    ...(partner ? [toParticipant(partner, 'Your person')] : []),
  ];
}

function PreviewApp({
  profile,
  world,
  onSignOut,
  onUnlinkPartner,
  previewMode = false,
  onExitPreview,
}: Partial<AuthenticatedContext> & { previewMode?: boolean; onExitPreview?: () => void } = {}) {
  const [page, setPage] = useState<PageId>(getInitialPage);
  const [participants, setParticipants] = useState(() => (
    profile && world ? makePreviewParticipants(profile, world) : initialParticipants
  ));
  const [editingParticipantId, setEditingParticipantId] = useState<string | null>(null);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [celebrationActive, setCelebrationActive] = useState(false);
  const [questToast, setQuestToast] = useState<QuestNotification | null>(null);
  const [questNotificationRevision, setQuestNotificationRevision] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const lastCelebrationKey = useRef(0);
  const handledQuestNotifications = useRef(new Set<string>());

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
    if (!profile) return;

    let active = true;
    const handleNotification = (notification: QuestNotification) => {
      if (handledQuestNotifications.current.has(notification.id)) return;
      handledQuestNotifications.current.add(notification.id);
      setQuestToast(notification);
      if (notification.kind === 'quest') setQuestNotificationRevision((revision) => revision + 1);
      if (notification.kind === 'quest' && notification.payload?.event === 'quest_completed') {
        setCelebrationKey((key) => key + 1);
      }
      void markQuestNotificationRead(notification.id).catch(() => undefined);
    };

    listUnreadNotifications(profile.id)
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
        void Promise.all(unreadNotifications.map(({ id }) => markQuestNotificationRead(id))).catch(() => undefined);
      })
      .catch(() => undefined);

    const unsubscribe = subscribeToNotifications(profile.id, handleNotification);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [profile?.id]);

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
  const previewLabel = profile ? 'SAMPLE ACTIVITY' : previewMode ? 'PREVIEW MODE' : 'LOCAL PREVIEW';

  async function saveParticipant(updatedParticipant: ParticipantPreview) {
    if (profile && updatedParticipant.relationship === 'You') {
      await saveParticipantStatus({
        status: updatedParticipant.status,
        statusNote: updatedParticipant.statusNote,
        schedule: updatedParticipant.schedule,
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
        <span className="sidebar-caption">YOUR SHARED PLACE</span>
        <Navigation page={page} onNavigate={setPage} />
        <div className="sidebar-footer">
          <img className="sidebar-mantra" src={betterTogetherArt} alt="Better together" />
          <span className="sidebar-status"><span className="online-dot" /> {previewLabel}</span>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <a className="wordmark mobile-wordmark" href="#home" onClick={(event) => { event.preventDefault(); setPage('home'); }}>
            <img className="wordmark-lockup" src={logoLockup} alt="Little Worlds home" />
          </a>
          <span className="preview-label"><span />{previewLabel}</span>
          <button className="profile-button" type="button" aria-label="Open profile settings" onClick={() => setPage('more')}>
            <span>{profile?.display_name.slice(0, 1).toUpperCase() ?? 'M'}</span>
            <span className="profile-online" />
          </button>
        </header>

        <main className="page-content">
          {page === 'home' && (
            <HomePage
              participants={participants}
              now={now}
              ambience={ambience}
              celebrationActive={celebrationActive}
              onEditStatus={setEditingParticipantId}
              onOpenMoments={() => setPage('moments')}
            />
          )}
          {page === 'quests' && <QuestsPage profile={profile} world={world} notificationRevision={questNotificationRevision} onQuestCompleted={() => setCelebrationKey((key) => key + 1)} />}
          {page === 'polls' && <PollsPage />}
          {page === 'moments' && <MomentsPage onOpenJournal={() => setPage('journal')} />}
          {page === 'more' && <MorePage onOpenJournal={() => setPage('journal')} onSignOut={onSignOut} onUnlinkPartner={onUnlinkPartner} onExitPreview={onExitPreview} />}
          {page === 'journal' && <JournalPage onBack={() => setPage('more')} />}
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
  now: Date;
  ambience: IslandAmbience;
  celebrationActive: boolean;
  onEditStatus: (participantId: string) => void;
  onOpenMoments: () => void;
}

function HomePage({ participants, now, ambience, celebrationActive, onEditStatus, onOpenMoments }: HomePageProps) {
  const AmbienceIcon = ambience === 'night' ? Moon : ambience === 'sunset' ? Sunset : Sun;
  const ambienceLabel = ambience === 'night'
    ? 'Night for both'
    : ambience === 'sunset'
      ? 'Golden hour'
      : 'Day for both';

  return (
    <div className="home-page">
      <section className="home-heading">
        <div className="welcome-copy">
          <h1>Welcome home, {participants.find(({ relationship }) => relationship === 'You')?.displayName ?? 'friend'}!</h1>
          <p className="home-subtitle">A little closer, wherever you are.</p>
        </div>
      </section>

      <div className="home-grid">
        <section className="scene-wrap" aria-label="Your shared island">
          <div className="scene-heading">
            <span className="location-pill"><MapPin size={14} /> CLOUDBERRY ISLAND</span>
          </div>
          <span className="scene-map-mark" aria-hidden="true"><Map size={19} /></span>
          <IslandScene
            participants={participants}
            ambience={ambience}
            now={now}
            celebrationActive={celebrationActive}
            onEditStatus={onEditStatus}
            onOpenMoments={onOpenMoments}
          />
          <div className="scene-caption">
            <span className="weather-pill"><AmbienceIcon size={15} /> {ambienceLabel}</span>
          </div>
        </section>

        <aside className="home-side-content" aria-label="Island updates">
          <section className="people-panel side-panel">
            <div className="side-panel-heading"><h2>Together here</h2><Heart size={21} /></div>
            {participants.map((participant) => {
              const isScheduled = participant.schedule
                && isScheduleActive(participant.schedule, participant.timeZone, now);
              const status = getParticipantStatus(participant, now);
              const statusDetail = isScheduled && participant.schedule
                ? formatSchedule(participant.schedule)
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
                      <PersonStatusContent participant={participant} status={status} statusDetail={statusDetail} isScheduled={Boolean(isScheduled)} />
                      <ChevronRight size={19} />
                    </button>
                  ) : (
                    <div className="person-row is-readonly" aria-label={`${participant.displayName}'s status`}>
                      <PersonStatusContent participant={participant} status={status} statusDetail={statusDetail} isScheduled={Boolean(isScheduled)} />
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          <section className="streak-panel side-panel">
            <div className="streak-heading">
              <span className="flame-icon"><Flame size={25} fill="currentColor" /></span>
              <span><strong>4-day streak</strong><small>Little days, side by side</small></span>
            </div>
            <div className="week-grid" aria-label="Four days of shared activity this week">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
                <span className="week-day" key={`${day}-${index}`}>
                  <span>{day}</span>
                  <i className={index < 3 ? 'is-done' : index === 3 ? 'is-today' : ''}>{index < 3 ? <Check size={13} /> : index === 3 ? <Sparkles size={13} /> : null}</i>
                </span>
              ))}
            </div>
          </section>

          <button className="mailbox-panel" type="button" onClick={onOpenMoments}>
            <span className="mailbox-copy">
              <span className="delivery-label"><i /> 1 NEW DELIVERY</span>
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
}: {
  participant: ParticipantPreview;
  status: string;
  statusDetail: string;
  isScheduled: boolean;
}) {
  return (
    <>
      <span className={`person-avatar ${participant.species}-avatar`}>
        <Character species={participant.species} pose={participant.pose} label="" />
      </span>
      <span className="person-copy">
        <strong>{participant.displayName} <small>{participant.relationship}</small></strong>
        <span><i className={`presence-dot ${isScheduled ? 'is-away' : ''}`} /> {status}{statusDetail ? ` · ${statusDetail}` : ''}</span>
      </span>
    </>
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

function PollsPage() {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  return (
    <div className="standard-page polls-page">
      <PageHeading title="Polls" subtitle="Let's decide together!" action="Create a poll" />
      <section className="poll-panel active-poll-panel">
        <div className="panel-topline"><span className="active-poll-label">Active poll</span><span className="poll-status"><span /> One vote in</span></div>
        <h2>{samplePoll.question}</h2>
        <div className="poll-options poll-choice-grid">
          {samplePoll.options.map((option) => (
            <button className={`poll-choice ${selectedOption === option ? 'is-selected' : ''}`} type="button" key={option} aria-pressed={selectedOption === option} onClick={() => setSelectedOption(option)}>
              <span className="cookie-art"><Cookie size={38} /></span><strong>{option}</strong>
            </button>
          ))}
        </div>
        <div className="poll-vote-status">
          <span className="vote-avatar vote-one"><Heart size={14} /></span>
          <span className="vote-avatar vote-two"><Heart size={14} /></span>
          <p>{selectedOption ? 'You voted! Waiting for your friend…' : 'Choose your favourite. Private until both vote.'}</p>
        </div>
      </section>
      <section className="past-polls-section">
        <div className="section-label-row"><h2>Past polls</h2><button className="see-all-button" type="button">See all <ArrowRight size={15} /></button></div>
        <article className="past-poll-card">
          <div className="past-poll-heading"><span className="past-poll-icon"><Vote size={20} /></span><span><strong>{pastPoll.question}</strong><small>Both voted</small></span></div>
          {pastPoll.options.map((option) => (
            <div className="result-row" key={option.label}>
              <span>{option.label}</span><span className="result-track"><i style={{ width: `${option.percentage}%` }} /></span><strong>{option.percentage}%</strong>
            </div>
          ))}
        </article>
      </section>
    </div>
  );
}

function MomentsPage({ onOpenJournal }: { onOpenJournal: () => void }) {
  const [tab, setTab] = useState<'today' | 'past'>('today');

  return (
    <div className="standard-page moments-page">
      <PageHeading title="Little Moments" subtitle="Small questions. Big connection." />
      <div className="filter-row segmented-filters" role="tablist" aria-label="Little Moments views">
        <button className={`filter-chip ${tab === 'today' ? 'selected' : ''}`} type="button" role="tab" aria-selected={tab === 'today'} onClick={() => setTab('today')}>For today</button>
        <button className={`filter-chip ${tab === 'past' ? 'selected' : ''}`} type="button" role="tab" aria-selected={tab === 'past'} onClick={() => setTab('past')}>Past moments</button>
      </div>
      {tab === 'today' ? (
        <div className="moment-card-list">
          <button className="moment-prompt-card daily-card" type="button">
            <span className="moment-kind-icon daily-icon"><Sun size={28} /></span>
            <span className="moment-card-copy"><span className="prompt-kind">DAILY PROMPT</span><strong>{dailyPrompt}</strong><small>Answer by 10 PM today</small></span>
            <ChevronRight size={20} />
          </button>
          <button className="moment-prompt-card bedtime-card" type="button">
            <span className="moment-kind-icon bedtime-icon"><Moon size={27} /></span>
            <span className="moment-card-copy"><span className="prompt-kind">BEDTIME REFLECTION</span><strong>{bedtimePrompt}</strong><small>Your response will be shared at bedtime</small></span>
            <ChevronRight size={20} />
          </button>
        </div>
      ) : (
        <section className="past-moments-list">
          {journalEntries.filter((entry) => entry.type === 'Little Moment').map((entry) => (
            <article className="past-moment-row" key={entry.id}><span className="past-moment-icon"><Heart size={18} /></span><span><strong>{entry.title}</strong><small>{entry.dateLabel}</small></span><ChevronRight size={18} /></article>
          ))}
        </section>
      )}
      <button className="journal-entry-link" type="button" onClick={onOpenJournal}><span className="journal-icon"><BookHeart size={22} /></span><span><strong>View your journal</strong><small>See all your moments together</small></span><ChevronRight size={19} /></button>
    </div>
  );
}

function MorePage({ onOpenJournal, onSignOut, onUnlinkPartner, onExitPreview }: { onOpenJournal: () => void; onSignOut?: () => Promise<void>; onUnlinkPartner?: () => Promise<void>; onExitPreview?: () => void }) {
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkError, setUnlinkError] = useState('');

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

  return (
    <div className="standard-page more-page">
      <PageHeading title="More" subtitle="Make Little Worlds your own." />
      <button className="journal-entry-link more-journal-link" type="button" onClick={onOpenJournal}><span className="journal-icon"><BookOpen size={22} /></span><span><strong>Memory Journal</strong><small>Our story, together</small></span><ChevronRight size={19} /></button>
      {onSignOut && <PushNotificationsControl />}
      <div className="more-tile-grid">
        <button className="more-tile" type="button"><span className="more-tile-icon character-tile-icon"><Palette size={25} /></span><strong>Character customization</strong><small>Choose your look</small><ArrowRight size={17} /></button>
        <button className="more-tile" type="button"><span className="more-tile-icon settings-tile-icon"><Settings2 size={25} /></span><strong>Settings</strong><small>App preferences</small><ArrowRight size={17} /></button>
        <button className="more-tile" type="button"><span className="more-tile-icon about-tile-icon"><Info size={25} /></span><strong>About Little Worlds</strong><small>Our story and details</small><ArrowRight size={17} /></button>
        {onSignOut && <button className="more-tile" type="button" onClick={() => void onSignOut()}><span className="more-tile-icon logout-tile-icon"><LogOut size={25} /></span><strong>Log out</strong><small>Sign out of your account</small><ArrowRight size={17} /></button>}
      </div>
      {onUnlinkPartner && (
        <button className="unlink-partner-action" type="button" onClick={() => setConfirmUnlink(true)}>
          <span><strong>Unlink from partner</strong><small>Archive this shared world and start fresh</small></span>
          <ChevronRight size={18} />
        </button>
      )}
      <p className="preview-disclaimer">Activity content is still sample data; quests, polls, and moments are not saved yet.</p>
      {onExitPreview && <button className="preview-exit-button" type="button" onClick={onExitPreview}>Back to sign in</button>}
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

function JournalPage({ onBack }: { onBack: () => void }) {
  const [filter, setFilter] = useState<'All' | 'Quests' | 'Polls' | 'Little Moments'>('All');
  const filteredEntries = journalEntries.filter((entry) => filter === 'All' || entry.type === filter.slice(0, -1));

  return (
    <div className="standard-page journal-page">
      <button className="back-link" type="button" onClick={onBack}><ArrowLeft size={17} /> More</button>
      <PageHeading title="Memory Journal" subtitle="Our story, together." />
      <div className="filter-row segmented-filters journal-filters" role="group" aria-label="Journal filters">
        {(['All', 'Quests', 'Polls', 'Little Moments'] as const).map((option) => (
          <button className={`filter-chip ${filter === option ? 'selected' : ''}`} type="button" key={option} aria-pressed={filter === option} onClick={() => setFilter(option)}>{option}</button>
        ))}
      </div>
      <div className="journal-timeline">
        {filteredEntries.map((entry) => (
          <article className="journal-timeline-row" key={entry.id}>
            <time className="journal-date"><strong>{entry.dateLabel === 'Yesterday' ? '20' : entry.dateLabel === 'Sunday' ? '21' : '18'}</strong><span>DEC</span></time>
            <span className={`journal-entry-icon ${entry.type.toLowerCase().replace(' ', '-')}`}>
              {entry.type === 'Quest' ? <Star size={21} /> : entry.type === 'Poll' ? <Vote size={21} /> : <Heart size={21} />}
            </span>
            <div className="journal-timeline-copy"><span className="eyebrow">{entry.type === 'Quest' ? 'COMPLETED QUEST' : entry.type === 'Poll' ? 'POLL RESULTS' : 'LITTLE MOMENT'}</span><strong>{entry.title}</strong></div>
            <ChevronRight size={18} />
          </article>
        ))}
        {filteredEntries.length === 0 && <p className="list-empty">No memories in this chapter yet.</p>}
      </div>
    </div>
  );
}

export default App;