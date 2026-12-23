import { useState } from 'react';
import mailboxImage from '../../assets/foreground/mailbox.png';
import islandImage from '../../assets/background/cloudberry.jpeg';
import { Character } from './Character';

interface IslandSceneProps {
  onOpenMoments: () => void;
}

export function IslandScene({ onOpenMoments }: IslandSceneProps) {
  const [celebrating, setCelebrating] = useState(false);

  return (
    <div className="island-scene" aria-label="Cloudberry Island">
      <img className="island-background" src={islandImage} alt="" />
      <button
        className="scene-character scene-character-corgi"
        type="button"
        onClick={() => setCelebrating((value) => !value)}
        aria-label="Say hello to Miso"
      >
        <Character species="corgi" pose={celebrating ? 'celebrating' : 'front'} label="Miso the corgi" />
      </button>
      <button
        className="scene-character scene-character-cat"
        type="button"
        onClick={() => setCelebrating((value) => !value)}
        aria-label="Say hello to Juniper"
      >
        <Character species="cat" pose={celebrating ? 'celebrating' : 'threeQuarter'} label="Juniper the cat" />
      </button>
      <button className="mailbox-button" type="button" onClick={onOpenMoments} aria-label="Open Little Moments">
        <img src={mailboxImage} alt="" />
        <span className="mailbox-dot" aria-hidden="true" />
      </button>
      <span className="scene-sparkle sparkle-one" aria-hidden="true">✦</span>
      <span className="scene-sparkle sparkle-two" aria-hidden="true">✧</span>
    </div>
  );
}