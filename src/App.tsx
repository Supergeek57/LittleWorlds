import { useState } from 'react';
import {
  ArrowRight,
  BookHeart,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Flame,
  Globe2,
  Heart,
  House,
  ListChecks,
  Mail,
  Map,
  MapPin,
  Menu,
  Plus,
  Settings2,
  Sparkles,
  Sun,
  Vote,
} from 'lucide-react';
import logoLockup from '../assets/logos/logo-lockup-1200.png';
import mailboxImage from '../assets/foreground/mailbox.png';
import betterTogetherArt from '../assets/logos/better-together-640.png';
import { dailyPrompt, bedtimePrompt, journalEntries, quests, samplePoll } from './data';
import { Character } from './components/Character';
import { IslandScene } from './components/IslandScene';
import type { PageId } from './types';

const navigation: { id: PageId; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'quests', label: 'Quests', icon: ListChecks },
  { id: 'polls', label: 'Polls', icon: Vote },
  { id: 'moments', label: 'Moments', icon: Mail },
  { id: 'more', label: 'More', icon: Menu },
];

function App() {
  const [page, setPage] = useState<PageId>('home');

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
          <span className="sidebar-status"><span className="online-dot" /> LOCAL PREVIEW</span>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <a className="wordmark mobile-wordmark" href="#home" onClick={(event) => { event.preventDefault(); setPage('home'); }}>
            <img className="wordmark-lockup" src={logoLockup} alt="Little Worlds home" />
          </a>
          <span className="preview-label"><span />LOCAL PREVIEW</span>
          <button className="profile-button" type="button" aria-label="Open profile settings" onClick={() => setPage('more')}>
            <span>M</span>
            <span className="profile-online" />
          </button>
        </header>

        <main className="page-content">
          {page === 'home' && <HomePage onOpenMoments={() => setPage('moments')} />}
          {page === 'quests' && <QuestsPage />}
          {page === 'polls' && <PollsPage />}
          {page === 'moments' && <MomentsPage />}
          {page === 'more' && <MorePage />}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Main navigation">
        <Navigation page={page} onNavigate={setPage} />
      </nav>
    </div>
  );
}

interface NavigationProps {
  page: PageId;
  onNavigate: (page: PageId) => void;
}

function Navigation({ page, onNavigate }: NavigationProps) {
  return (
    <div className="nav-items">
      {navigation.map(({ id, label, icon: Icon }) => (
        <button
          className={`nav-item ${page === id ? 'is-active' : ''}`}
          key={id}
          type="button"
          onClick={() => onNavigate(id)}
          aria-current={page === id ? 'page' : undefined}
        >
          <Icon size={19} strokeWidth={page === id ? 2.2 : 1.8} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

function HomePage({ onOpenMoments }: { onOpenMoments: () => void }) {
  return (
    <div className="home-page">
      <section className="home-heading">
        <div className="welcome-copy">
          <p className="eyebrow welcome-eyebrow"><MapPin size={14} /> OUR LITTLE CORNER</p>
          <h1>Welcome home, Miso!</h1>
          <p className="home-subtitle">A little closer, wherever you are.</p>
        </div>
        <span className="world-map-chip"><Globe2 size={18} /> Cloudberry Island</span>
      </section>

      <div className="home-grid">
        <section className="scene-wrap" aria-label="Your shared island">
          <div className="scene-heading">
            <span className="location-pill"><MapPin size={14} /> HOME ISLAND</span>
            <h2>Cloudberry Island</h2>
          </div>
          <span className="scene-map-mark" aria-hidden="true"><Map size={19} /></span>
          <IslandScene onOpenMoments={onOpenMoments} />
          <div className="scene-caption">
            <span>Your little corner of the world</span>
            <span className="weather-pill"><Sun size={15} /> A lovely day</span>
          </div>
        </section>

        <aside className="home-side-content" aria-label="Island updates">
          <section className="people-panel side-panel">
            <div className="side-panel-heading"><h2>Together here</h2><Heart size={21} /></div>
            <div className="person-row">
              <span className="person-avatar corgi-avatar"><Character species="corgi" pose="front" label="" /></span>
              <span className="person-copy"><strong>Miso <small>You</small></strong><span><i className="presence-dot" /> On the island</span></span>
              <ChevronRight size={19} />
            </div>
            <div className="person-row">
              <span className="person-avatar cat-avatar"><Character species="cat" pose="threeQuarter" label="" /></span>
              <span className="person-copy"><strong>Juniper <small>Your person</small></strong><span><i className="presence-dot is-away" /> Reading in the sun</span></span>
              <ChevronRight size={19} />
            </div>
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

function PageHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: string }) {
  return (
    <header className="page-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></div>
      {action && <button className="icon-action" type="button" aria-label={action}><Plus size={19} /></button>}
    </header>
  );
}

function QuestsPage() {
  return (
    <div className="standard-page">
      <PageHeading eyebrow="LITTLE PLANS, SIDE BY SIDE" title="Quests" action="Create a quest" />
      <div className="filter-row" role="group" aria-label="Quest filters">
        <button className="filter-chip selected" type="button">All <span>3</span></button>
        <button className="filter-chip" type="button">For today</button>
        <button className="filter-chip" type="button">Together</button>
      </div>
      <section className="list-section">
        <div className="section-label-row"><h2>On our minds</h2><span className="section-count">2 open</span></div>
        {quests.filter((quest) => !quest.completed).map((quest) => (
          <article className="quest-row" key={quest.id}>
            <button className="check-button" type="button" aria-label={`Mark ${quest.title} complete`}><Check size={15} /></button>
            <div className="quest-copy"><h3>{quest.title}</h3><span>{quest.category} <span aria-hidden="true">·</span> {quest.dueLabel}</span></div>
            <span className="quest-shared" aria-label="Shared quest"><Sparkles size={15} /></span>
          </article>
        ))}
      </section>
      <section className="list-section completed-section">
        <div className="section-label-row"><h2>Done together</h2><span className="section-count">A small win</span></div>
        {quests.filter((quest) => quest.completed).map((quest) => (
          <article className="quest-row is-completed" key={quest.id}>
            <span className="check-button checked"><Check size={15} /></span>
            <div className="quest-copy"><h3>{quest.title}</h3><span>Saved to your journal</span></div>
          </article>
        ))}
      </section>
    </div>
  );
}

function PollsPage() {
  return (
    <div className="standard-page">
      <PageHeading eyebrow="PICK A LITTLE THING" title="Polls" action="Create a poll" />
      <section className="poll-panel">
        <div className="panel-topline"><span className="eyebrow">WAITING FOR YOUR PICK</span><span className="poll-status"><span /> One vote in</span></div>
        <h2>{samplePoll.question}</h2>
        <div className="poll-options">
          {samplePoll.options.map((option, index) => <button className="poll-option" type="button" key={option}><span className="option-letter">{index === 0 ? 'A' : 'B'}</span>{option}<span className="option-radio" /></button>)}
        </div>
        <p className="privacy-note"><CircleHelp size={15} /> Results appear after you have both voted.</p>
      </section>
      <div className="history-link"><span>Past polls</span><ChevronRight size={18} /></div>
    </div>
  );
}

function MomentsPage() {
  return (
    <div className="standard-page moments-page">
      <PageHeading eyebrow="A NOTE FROM YOUR PERSON" title="Little Moments" />
      <section className="inbox-banner">
        <span className="inbox-icon"><Mail size={24} /></span>
        <div><p className="eyebrow">IN YOUR MAILBOX</p><h2>One little note, just for you</h2><p>Delivered at your bedtime</p></div>
        <span className="unread-indicator" aria-label="Unread" />
      </section>
      <section className="prompt-card daily-card">
        <div className="prompt-meta"><span className="prompt-kind">DAILY HELLO</span><span>Today</span></div>
        <h2>{dailyPrompt}</h2>
        <button className="text-action" type="button">Write a reply <ChevronRight size={17} /></button>
      </section>
      <section className="prompt-card bedtime-card">
        <div className="prompt-meta"><span className="prompt-kind">BEDTIME REFLECTION</span><span><Clock3 size={13} /> PRIVATE UNTIL 9:30 PM</span></div>
        <h2>{bedtimePrompt}</h2>
        <p>Your answer stays private until it reaches them.</p>
        <button className="text-action" type="button">Write when ready <ChevronRight size={17} /></button>
      </section>
    </div>
  );
}

function MorePage() {
  return (
    <div className="standard-page more-page">
      <PageHeading eyebrow="YOUR SHARED HISTORY & HOME" title="More" />
      <section className="journal-preview">
        <div className="journal-heading"><span className="journal-icon"><BookHeart size={20} /></span><div><h2>Memory Journal</h2><p>Little things worth keeping</p></div><ChevronRight size={18} /></div>
        <div className="journal-list">
          {journalEntries.map((entry) => <article className="journal-row" key={entry.id}><span className={`journal-type type-${entry.type.toLowerCase().replace(' ', '-')}`} /> <div><span className="eyebrow">{entry.type}</span><h3>{entry.title}</h3></div><time>{entry.dateLabel}</time></article>)}
        </div>
      </section>
      <div className="settings-list">
        <button type="button"><span className="settings-icon"><Sparkles size={17} /></span><span><strong>Our characters</strong><small>Make them feel like you</small></span><ChevronRight size={18} /></button>
        <button type="button"><span className="settings-icon"><Settings2 size={17} /></span><span><strong>Settings</strong><small>Notifications, bedtime, account</small></span><ChevronRight size={18} /></button>
      </div>
      <p className="preview-disclaimer">Preview content only. Nothing here is saved or shared yet.</p>
    </div>
  );
}

export default App;