import { useEffect, useRef, useState } from 'react';
import mailboxImage from '../../assets/foreground/mailbox.png';
import dayIslandImage from '../../assets/background/cloudberry-day-1200.jpg';
import sunsetIslandImage from '../../assets/background/cloudberry-sunset-1200.jpg';
import nightIslandImage from '../../assets/background/cloudberry-night-1200.jpg';
import { getParticipantStatus, isSleepingAt } from '../services/participantStatus';
import { Character } from './Character';
import type { CharacterPose, IslandAmbience, ParticipantPreview } from '../types';

const islandBackgrounds: Record<IslandAmbience, string> = {
  day: dayIslandImage,
  sunset: sunsetIslandImage,
  night: nightIslandImage,
};

interface IslandSceneProps {
  participants: ParticipantPreview[];
  ambience: IslandAmbience;
  now: Date;
  celebrationActive: boolean;
  hasUnreadMoments: boolean;
  onEditStatus: (participantId: string) => void;
  onOpenMoments: () => void;
}

interface MailboxPosition {
  left: number;
  top: number;
  size: number;
}

function getMailboxPosition(scene: HTMLDivElement, background: HTMLImageElement): MailboxPosition | null {
  const { width: sceneWidth, height: sceneHeight } = scene.getBoundingClientRect();
  const { naturalWidth, naturalHeight } = background;

  if (!sceneWidth || !sceneHeight || !naturalWidth || !naturalHeight) return null;

  const scale = Math.max(sceneWidth / naturalWidth, sceneHeight / naturalHeight);
  const imageWidth = naturalWidth * scale;
  const imageHeight = naturalHeight * scale;
  const imageLeft = (sceneWidth - imageWidth) * 0.5;
  const imageTop = (sceneHeight - imageHeight) * 0.59;
  const size = Math.min(126, Math.max(88, imageWidth * 0.12));

  // Keep the mailbox base anchored to the same grass point in the source art as cover crops change.
  return {
    left: imageLeft + imageWidth * 0.64 - size * 0.5,
    top: imageTop + imageHeight * 0.67 - size * 0.9,
    size,
  };
}

export function IslandScene({ participants, ambience, now, celebrationActive, hasUnreadMoments, onEditStatus, onOpenMoments }: IslandSceneProps) {
  const [mailboxPosition, setMailboxPosition] = useState<MailboxPosition | null>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const backgroundRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const background = backgroundRef.current;
    if (!scene || !background) return;

    const updatePosition = () => {
      const position = getMailboxPosition(scene, background);
      if (position) setMailboxPosition(position);
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updatePosition);

    observer?.observe(scene);
    background.addEventListener('load', updatePosition);
    updatePosition();

    return () => {
      observer?.disconnect();
      background.removeEventListener('load', updatePosition);
    };
  }, []);

  return (
    <div ref={sceneRef} className={`island-scene ambience-${ambience}`} aria-label={`Cloudberry Island at ${ambience === 'sunset' ? 'golden hour' : ambience}`}>
      <img ref={backgroundRef} className="island-background" src={islandBackgrounds[ambience]} alt="" />
      {participants.map((participant, index) => (
        <SceneCharacter
          key={participant.id}
          participant={participant}
          now={now}
          celebrationActive={celebrationActive}
          staggerIndex={index}
          onEditStatus={onEditStatus}
        />
      ))}
      {celebrationActive && (
        <div className="celebration-sparkles" aria-hidden="true">
          <span className="celebration-sparkle sparkle-a">✦</span>
          <span className="celebration-sparkle sparkle-b">✧</span>
          <span className="celebration-sparkle sparkle-c">✦</span>
          <span className="celebration-sparkle sparkle-d">✧</span>
        </div>
      )}
      <button
        className="mailbox-button"
        type="button"
        onClick={onOpenMoments}
        aria-label="Open Little Moments"
        style={mailboxPosition ? {
          left: mailboxPosition.left,
          top: mailboxPosition.top,
          width: mailboxPosition.size,
        } : { visibility: 'hidden' }}
      >
        <img src={mailboxImage} alt="" />
        {hasUnreadMoments && <span className="mailbox-dot" aria-hidden="true" />}
      </button>
      <span className="scene-sparkle sparkle-one" aria-hidden="true">✦</span>
      <span className="scene-sparkle sparkle-two" aria-hidden="true">✧</span>
    </div>
  );
}

function SceneCharacter({
  participant,
  now,
  celebrationActive,
  staggerIndex,
  onEditStatus,
}: {
  participant: ParticipantPreview;
  now: Date;
  celebrationActive: boolean;
  staggerIndex: number;
  onEditStatus: (participantId: string) => void;
}) {
  const [poseIndex, setPoseIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const sleeping = isSleepingAt(participant, now);
  const status = getParticipantStatus(participant, now);
  const idlePoses = [participant.pose, 'front', 'threeQuarter', 'side'].filter(
    (pose, index, poses) => poses.indexOf(pose) === index,
  ) as CharacterPose[];

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    if (celebrationActive || sleeping || reducedMotion) return;

    const timeoutId = window.setTimeout(() => setPoseIndex((index) => index + 1), 8500 + staggerIndex * 2600);
    return () => window.clearTimeout(timeoutId);
  }, [celebrationActive, poseIndex, reducedMotion, sleeping, staggerIndex]);

  const pose: CharacterPose = celebrationActive
    ? 'celebrating'
    : sleeping
      ? 'sleeping'
      : idlePoses[poseIndex % idlePoses.length];
  const characterClassName = `scene-character scene-character-${participant.species}`;
  const character = (
    <Character
      key={pose}
      className="pet-pose-transition"
      species={participant.species}
      pose={pose}
      label={`${participant.displayName}, ${status}`}
    />
  );

  return participant.relationship === 'You' ? (
    <button
      className={`${characterClassName} ${celebrationActive ? 'is-celebrating' : ''} ${sleeping ? 'is-sleeping' : ''}`}
      type="button"
      onClick={() => onEditStatus(participant.id)}
      aria-label={`View and update ${participant.displayName}'s status: ${status}`}
    >
      {character}
    </button>
  ) : (
    <span className={`${characterClassName} ${celebrationActive ? 'is-celebrating' : ''} ${sleeping ? 'is-sleeping' : ''}`}>
      {character}
    </span>
  );
}