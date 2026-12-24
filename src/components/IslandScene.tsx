import { useEffect, useRef, useState } from 'react';
import mailboxImage from '../../assets/foreground/mailbox.png';
import dayIslandImage from '../../assets/background/cloudberry-day-1200.jpg';
import sunsetIslandImage from '../../assets/background/cloudberry-sunset-1200.jpg';
import nightIslandImage from '../../assets/background/cloudberry-night-1200.jpg';
import { getParticipantStatus, isSleepingAt } from '../services/participantStatus';
import { Character } from './Character';
import type { CharacterPose, CharacterSpecies, IslandAmbience, ParticipantPreview } from '../types';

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
  pollReaction: 'same' | 'different' | null;
  hasUnreadMoments: boolean;
  onEditStatus: (participantId: string) => void;
  onViewPartner: (participantId: string) => void;
  onOpenMoments: () => void;
}

interface MailboxPosition {
  left: number;
  top: number;
  size: number;
}

interface CharacterPosition {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface BackgroundLayout {
  sceneWidth: number;
  sceneHeight: number;
  imageWidth: number;
  imageHeight: number;
  imageLeft: number;
  imageTop: number;
}

function getBackgroundLayout(scene: HTMLDivElement, background: HTMLImageElement): BackgroundLayout | null {
  const { width: sceneWidth, height: sceneHeight } = scene.getBoundingClientRect();
  const { naturalWidth, naturalHeight } = background;

  if (!sceneWidth || !sceneHeight || !naturalWidth || !naturalHeight) return null;

  const scale = Math.max(sceneWidth / naturalWidth, sceneHeight / naturalHeight);
  const imageWidth = naturalWidth * scale;
  const imageHeight = naturalHeight * scale;
  const imageLeft = (sceneWidth - imageWidth) * 0.5;
  const imageTop = (sceneHeight - imageHeight) * 0.59;

  return { sceneWidth, sceneHeight, imageWidth, imageHeight, imageLeft, imageTop };
}

function getMailboxPosition(scene: HTMLDivElement, background: HTMLImageElement): MailboxPosition | null {
  const layout = getBackgroundLayout(scene, background);
  if (!layout) return null;
  const { imageWidth, imageHeight, imageLeft, imageTop } = layout;
  const size = Math.min(126, Math.max(88, imageWidth * 0.12));

  // Keep the mailbox base anchored to the same grass point in the source art as cover crops change.
  return {
    left: imageLeft + imageWidth * 0.64 - size * 0.5,
    top: imageTop + imageHeight * 0.67 - size * 0.9,
    size,
  };
}

function getCharacterPositions(scene: HTMLDivElement, background: HTMLImageElement): Record<CharacterSpecies, CharacterPosition> | null {
  const layout = getBackgroundLayout(scene, background);
  if (!layout) return null;
  const { sceneWidth, sceneHeight, imageWidth, imageLeft } = layout;
  const sceneAspectRatio = sceneWidth / sceneHeight;
  const groundRatio = Math.min(0.90, Math.max(0.82, 0.82 + (sceneAspectRatio - 0.9) * 0.18));
  const groundY = sceneHeight * groundRatio;

  const placeCharacter = (sourceCenterX: number, widthRatio: number, minWidth: number, maxWidth: number): CharacterPosition => {
    const width = Math.min(maxWidth, Math.max(minWidth, sceneWidth * widthRatio));
    const height = sceneHeight * 0.27;
    const groundX = imageLeft + imageWidth * sourceCenterX;
    return {
      left: groundX - width * 0.5,
      top: groundY - height * 0.90,
      width,
      height,
    };
  };

  return {
    corgi: placeCharacter(0.39, 0.23, 76, 138),
    cat: placeCharacter(0.53, 0.21, 72, 128),
  };
}

export function IslandScene({ participants, ambience, now, celebrationActive, pollReaction, hasUnreadMoments, onEditStatus, onViewPartner, onOpenMoments }: IslandSceneProps) {
  const [mailboxPosition, setMailboxPosition] = useState<MailboxPosition | null>(null);
  const [characterPositions, setCharacterPositions] = useState<Record<CharacterSpecies, CharacterPosition> | null>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const backgroundRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const background = backgroundRef.current;
    if (!scene || !background) return;

    const updatePosition = () => {
      const position = getMailboxPosition(scene, background);
      if (position) setMailboxPosition(position);
      const nextCharacterPositions = getCharacterPositions(scene, background);
      if (nextCharacterPositions) setCharacterPositions(nextCharacterPositions);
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
          pollReaction={pollReaction}
          staggerIndex={index}
          position={characterPositions?.[participant.species] ?? null}
          onEditStatus={onEditStatus}
          onViewPartner={onViewPartner}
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
  pollReaction,
  staggerIndex,
  position,
  onEditStatus,
  onViewPartner,
}: {
  participant: ParticipantPreview;
  now: Date;
  celebrationActive: boolean;
  pollReaction: 'same' | 'different' | null;
  staggerIndex: number;
  position: CharacterPosition | null;
  onEditStatus: (participantId: string) => void;
  onViewPartner: (participantId: string) => void;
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
    if (celebrationActive || pollReaction || sleeping || reducedMotion) return;

    const timeoutId = window.setTimeout(() => setPoseIndex((index) => index + 1), 8500 + staggerIndex * 2600);
    return () => window.clearTimeout(timeoutId);
  }, [celebrationActive, pollReaction, poseIndex, reducedMotion, sleeping, staggerIndex]);

  const pose: CharacterPose = celebrationActive
    ? 'celebrating'
    : pollReaction === 'same'
      ? 'celebrating'
      : pollReaction === 'different'
      ? 'surprised'
      : sleeping
      ? 'sleeping'
      : idlePoses[poseIndex % idlePoses.length];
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
      className={`${characterClassName} ${celebrationActive ? 'is-celebrating' : ''} ${pollReaction === 'same' ? 'is-poll-same' : ''} ${pollReaction === 'different' ? 'is-poll-different' : ''} ${sleeping ? 'is-sleeping' : ''}`}
      style={position ? { left: position.left, top: position.top, width: position.width, height: position.height } : { visibility: 'hidden' }}
      type="button"
      onClick={() => onEditStatus(participant.id)}
      aria-label={`View and update ${participant.displayName}'s status: ${status}`}
    >
      {character}
    </button>
  ) : (
    <button className={`${characterClassName} ${celebrationActive ? 'is-celebrating' : ''} ${pollReaction === 'same' ? 'is-poll-same' : ''} ${pollReaction === 'different' ? 'is-poll-different' : ''} ${sleeping ? 'is-sleeping' : ''}`} style={position ? { left: position.left, top: position.top, width: position.width, height: position.height } : { visibility: 'hidden' }} type="button" onClick={() => onViewPartner(participant.id)} aria-label={`View ${participant.displayName}'s status and routine`}>
      {character}
    </button>
  );
}