import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronRight, Clock3, Inbox, Plus, Send, Sprout, Star } from 'lucide-react';
import { Character } from './Character';
import { QuestComposer, type QuestDraft } from './QuestComposer';
import { completeQuest, createQuest, listQuestNotifications, listWorldQuests, subscribeToQuestChanges, type QuestCategory, type QuestNotification, type QuestRecord } from '../services/quests';
import { formatPetAndPersonName } from '../services/personNames';
import type { AccountProfile, WorldSnapshot } from '../types';

const previewQuests: QuestRecord[] = [
  { id: 'preview-trip', world_id: 'preview-world', sender_id: 'miso', recipient_id: 'juniper', title: 'Plan our next trip', description: 'Dream big and pick a place.', category: 'special', due_at: null, completed_at: null, completed_by: null, created_at: '2026-12-23T12:00:00Z', updated_at: '2026-12-23T12:00:00Z' },
  { id: 'preview-coffee', world_id: 'preview-world', sender_id: 'juniper', recipient_id: 'miso', title: 'Try a new coffee shop', description: 'Find a cozy cafe nearby.', category: 'daily', due_at: null, completed_at: null, completed_by: null, created_at: '2026-12-23T12:00:00Z', updated_at: '2026-12-23T12:00:00Z' },
  { id: 'preview-plants', world_id: 'preview-world', sender_id: 'miso', recipient_id: 'juniper', title: 'Water the plants', description: 'Keep our island blooming.', category: 'daily', due_at: null, completed_at: '2026-12-22T18:00:00Z', completed_by: 'juniper', created_at: '2026-12-22T10:00:00Z', updated_at: '2026-12-22T18:00:00Z' },
  { id: 'preview-photo', world_id: 'preview-world', sender_id: 'juniper', recipient_id: 'miso', title: 'Take a weekend photo', description: 'Capture one little moment.', category: 'weekly', due_at: null, completed_at: '2026-12-21T18:00:00Z', completed_by: 'miso', created_at: '2026-12-20T10:00:00Z', updated_at: '2026-12-21T18:00:00Z' },
];

interface QuestsPageProps {
  profile?: AccountProfile;
  world?: WorldSnapshot;
  now: Date;
  notificationRevision: number;
  onQuestCompleted: () => void;
}

function formatDueDate(dueAt: string | null) {
  if (!dueAt) return '';
  return new Date(dueAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatCategory(category: QuestCategory) {
  return category[0].toUpperCase() + category.slice(1);
}

function localDateKey(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function QuestsPage({ profile, world, now, notificationRevision, onQuestCompleted }: QuestsPageProps) {
  const [tab, setTab] = useState<'sent' | 'received'>('received');
  const [liveQuests, setLiveQuests] = useState<QuestRecord[]>([]);
  const [previewQuestList, setPreviewQuestList] = useState(previewQuests);
  const [notifications, setNotifications] = useState<QuestNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyQuestId, setBusyQuestId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [questCelebrationCount, setQuestCelebrationCount] = useState(0);
  const [questCelebrationActive, setQuestCelebrationActive] = useState(false);
  const completionHandler = useRef(onQuestCompleted);
  const isLive = Boolean(profile && world);

  useEffect(() => {
    completionHandler.current = onQuestCompleted;
  }, [onQuestCompleted]);

  useEffect(() => {
    if (questCelebrationCount === 0) return;
    setQuestCelebrationActive(true);
    const timeoutId = window.setTimeout(() => setQuestCelebrationActive(false), 2600);
    return () => window.clearTimeout(timeoutId);
  }, [questCelebrationCount]);

  useEffect(() => {
    if (!profile || !world) return;

    let active = true;
    const refresh = async () => {
      try {
        const [nextQuests, nextNotifications] = await Promise.all([
          listWorldQuests(world.id),
          listQuestNotifications(profile.id, world.id),
        ]);
        if (!active) return;
        setLiveQuests(nextQuests);
        setNotifications(nextNotifications);
        setError('');
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load quests.');
      } finally {
        if (active) setLoading(false);
      }
    };

    setLoading(true);
    void refresh();
    const unsubscribeQuests = subscribeToQuestChanges(world.id, () => { void refresh(); });
    return () => {
      active = false;
      unsubscribeQuests();
    };
  }, [profile?.id, world?.id]);

  useEffect(() => {
    if (!profile || !world || notificationRevision === 0) return;
    let active = true;
    void listQuestNotifications(profile.id, world.id)
      .then((nextNotifications) => { if (active) setNotifications(nextNotifications); })
      .catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load notifications.'); });
    return () => { active = false; };
  }, [notificationRevision, profile?.id, world?.id]);

  const currentUserId = profile?.id ?? 'miso';
  const partner = world?.members.find((member) => member.id !== currentUserId);
  const partnerId = partner?.id ?? 'juniper';
  const quests = isLive ? liveQuests : previewQuestList;
  const filteredQuests = quests.filter((quest) => tab === 'sent'
    ? quest.sender_id === currentUserId
    : quest.recipient_id === currentUserId);
  const openQuests = filteredQuests.filter((quest) => !quest.completed_at);
  const todayKey = localDateKey(now, profile?.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
  const completedQuests = filteredQuests.filter((quest) => (
    quest.completed_at && localDateKey(new Date(quest.completed_at), profile?.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone) === todayKey
  ));

  async function handleCreateQuest(draft: QuestDraft) {
    if (profile && world && partner) {
      const created = await createQuest({
        worldId: world.id,
        senderId: profile.id,
        recipientId: partner.id,
        ...draft,
      });
      setLiveQuests((current) => [created, ...current]);
      const nextNotifications = await listQuestNotifications(profile.id, world.id);
      setNotifications(nextNotifications);
      return;
    }

    const now = new Date().toISOString();
    setPreviewQuestList((current) => [{
      id: `preview-${crypto.randomUUID()}`,
      world_id: 'preview-world',
      sender_id: currentUserId,
      recipient_id: partnerId,
      title: draft.title,
      description: draft.description,
      category: draft.category,
      due_at: draft.dueAt,
      completed_at: null,
      completed_by: null,
      created_at: now,
      updated_at: now,
    }, ...current]);
  }

  async function handleCompleteQuest(questId: string) {
    setBusyQuestId(questId);
    setError('');
    try {
      if (profile && world) {
        const completed = await completeQuest(questId);
        setLiveQuests((current) => current.map((quest) => quest.id === questId ? completed : quest));
        setQuestCelebrationCount((count) => count + 1);
        completionHandler.current();
        setNotifications(await listQuestNotifications(profile.id, world.id));
      } else {
        const now = new Date().toISOString();
        setPreviewQuestList((current) => current.map((quest) => quest.id === questId
          ? { ...quest, completed_at: now, completed_by: currentUserId, updated_at: now }
          : quest));
        setQuestCelebrationCount((count) => count + 1);
        completionHandler.current();
      }
    } catch (completeError) {
      setError(completeError instanceof Error ? completeError.message : 'Could not complete this quest.');
    } finally {
      setBusyQuestId(null);
    }
  }

  function renderQuestCard(quest: QuestRecord, completed: boolean) {
    const isSender = quest.sender_id === currentUserId;
    const partnerName = partner ? formatPetAndPersonName(partner.display_name, partner.first_name) : 'your person';
    const otherName = isSender ? partnerName : 'you';
    const categoryIcon = quest.category === 'daily' ? <Sprout size={24} /> : quest.category === 'weekly' ? <Camera size={24} /> : <Star size={24} />;
    const dueLabel = formatDueDate(quest.due_at);
    const completedBy = quest.completed_by === currentUserId ? 'You completed this' : `${partnerName} completed this`;

    return (
      <article className={`quest-card ${completed ? 'is-completed' : ''}`} key={quest.id}>
        <span className={`quest-art quest-art-${completed ? 'done' : quest.category}`}>{completed ? <Check size={22} /> : categoryIcon}</span>
        <div className="quest-copy">
          <h3>{quest.title}</h3>
          {quest.description && <p>{quest.description}</p>}
          <span className="quest-meta-line">{completed ? completedBy : `${formatCategory(quest.category)}${dueLabel ? ` · Due ${dueLabel}` : ''}`}</span>
        </div>
        <div className="quest-actions">
          <span className={`quest-direction-label ${isSender ? 'sent' : 'received'}`}>{isSender ? `To ${otherName}` : `From ${partnerName}`}</span>
          {!completed && !isSender && (
            <button className="quest-complete" type="button" disabled={busyQuestId === quest.id} onClick={() => void handleCompleteQuest(quest.id)} aria-label={`Complete ${quest.title}`}>
              <Check size={16} />
            </button>
          )}
          {!completed && isSender && <span className="waiting-label">Waiting</span>}
        </div>
      </article>
    );
  }

  return (
    <div className="standard-page quests-page">
      <header className="page-heading">
        <div><h1>Quests</h1><p className="page-subtitle">Little plans you send each other.</p></div>
      </header>
      {questCelebrationActive && (
        <div className="poll-outcome-reaction is-same" role="status" aria-live="polite">
          <Character species={profile?.character_species ?? 'corgi'} pose="celebrating" label="Your companion celebrating" />
          <strong>Quest complete!</strong>
          <Character species={partner?.character_species ?? 'cat'} pose="celebrating" label="Your partner’s companion celebrating" />
        </div>
      )}
      <div className="filter-row segmented-filters quest-tabs" role="tablist" aria-label="Sent and received quests">
        <button className={`filter-chip ${tab === 'received' ? 'selected' : ''}`} type="button" role="tab" aria-selected={tab === 'received'} onClick={() => setTab('received')}><Inbox size={15} /> Received</button>
        <button className={`filter-chip ${tab === 'sent' ? 'selected' : ''}`} type="button" role="tab" aria-selected={tab === 'sent'} onClick={() => setTab('sent')}><Send size={15} /> Sent</button>
      </div>

      {notifications.length > 0 && (
        <section className="quest-notifications" aria-live="polite">
          <div className="section-label-row"><h2>Recent quest updates</h2></div>
          {notifications.slice(0, 3).map((notification) => (
            <p className="quest-notification" key={notification.id}><span className="notification-dot" />{notification.body}</p>
          ))}
        </section>
      )}

      {error && <p className="auth-error quest-error" role="alert">{error}</p>}
      {loading && isLive && <p className="quest-loading" aria-live="polite">Loading your quests…</p>}

      <section className="list-section">
        <div className="section-label-row"><h2>{tab === 'received' ? 'Sent to you' : 'Sent by you'}</h2><span className="section-count">{openQuests.length} open</span></div>
        {openQuests.map((quest) => renderQuestCard(quest, false))}
        {openQuests.length === 0 && <p className="list-empty">{tab === 'received' ? 'Nothing has been sent your way yet.' : 'You have not sent a quest yet.'}</p>}
      </section>

      <section className="list-section completed-section">
        <div className="section-label-row"><h2>Completed today</h2><span className="section-count">{completedQuests.length}</span></div>
        {completedQuests.map((quest) => renderQuestCard(quest, true))}
        {completedQuests.length === 0 && <p className="list-empty">No quests completed today. Older completions are saved in the Memory Journal.</p>}
      </section>

      <button className="add-quest-button" type="button" onClick={() => setComposerOpen(true)}><Plus size={19} /> Send a quest</button>
      {composerOpen && (
        <QuestComposer
          recipientName={partner ? formatPetAndPersonName(partner.display_name, partner.first_name) : 'your person'}
          onClose={() => setComposerOpen(false)}
          onCreate={handleCreateQuest}
        />
      )}
    </div>
  );
}
