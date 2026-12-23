import { useEffect, useRef, useState } from 'react';
import mailboxImage from '../../assets/foreground/mailbox.png';
import dayIslandImage from '../../assets/background/cloudberry-day-1200.jpg';
import sunsetIslandImage from '../../assets/background/cloudberry-sunset-1200.jpg';
import nightIslandImage from '../../assets/background/cloudberry-night-1200.jpg';
import { getParticipantStatus, isSleepingAt } from '../services/participantStatus';
import { Character } from './Character';
import type { IslandAmbience, ParticipantPreview } from '../types';

const islandBackgrounds: Record<IslandAmbience, string> = {
  day: dayIslandImage,
  sunset: sunsetIslandImage,
  night: nightIslandImage,
};

interface IslandSceneProps {
  participants: ParticipantPreview[];
  ambience: IslandAmbience;
  now: Date;
  celebrationKey: number;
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

export function IslandScene({ participants, ambience, now, celebrationKey, onEditStatus, onOpenMoments }: IslandSceneProps) {
  const [celebrating, setCelebrating] = useState(false);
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

  useEffect(() => {
    if (celebrationKey === 0) return;

    setCelebrating(true);
    const timeoutId = window.setTimeout(() => setCelebrating(false), 2400);
    return () => window.clearTimeout(timeoutId);
  }, [celebrationKey]);

  return (
    <div ref={sceneRef} className={`island-scene ambience-${ambience}`} aria-label={`Cloudberry Island at ${ambience === 'sunset' ? 'golden hour' : ambience}`}>
      <img ref={backgroundRef} className="island-background" src={islandBackgrounds[ambience]} alt="" />
      {participants.map((participant) => {
        const status = getParticipantStatus(participant, now);
        const pose = celebrating
          ? 'celebrating'
          : isSleepingAt(participant, now)
            ? 'sleeping'
            : participant.pose;
        const characterClassName = `scene-character scene-character-${participant.species}`;
        const character = (
          <Character
            species={participant.species}
            pose={pose}
            label={`${participant.displayName}, ${status}`}
          />
        );

        return participant.relationship === 'You' ? (
          <button
            className={`${characterClassName} ${celebrating ? 'is-celebrating' : ''}`}
            type="button"
            key={participant.id}
            onClick={() => onEditStatus(participant.id)}
            aria-label={`View and update ${participant.displayName}'s status: ${status}`}
          >
            {character}
          </button>
        ) : (
          <span className={`${characterClassName} ${celebrating ? 'is-celebrating' : ''}`} key={participant.id}>
            {character}
          </span>
        );
      })}
      {celebrating && (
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
        <span className="mailbox-dot" aria-hidden="true" />
      </button>
      <span className="scene-sparkle sparkle-one" aria-hidden="true">✦</span>
      <span className="scene-sparkle sparkle-two" aria-hidden="true">✧</span>
    </div>
  );
}