import { useEffect } from 'react';
import catFront from '../../assets/characters/cat/cat_front.png';
import catThreeQuarter from '../../assets/characters/cat/cat_34.png';
import catSide from '../../assets/characters/cat/cat_side.png';
import catCelebrating from '../../assets/characters/cat/cat_excited.png';
import catSad from '../../assets/characters/cat/cat_sad.png';
import catSurprised from '../../assets/characters/cat/cat_surprised.png';
import catSleeping from '../../assets/characters/cat/cat_asleep.png';
import corgiFront from '../../assets/characters/corgi/corgi_front.png';
import corgiThreeQuarter from '../../assets/characters/corgi/corgi_34.png';
import corgiSide from '../../assets/characters/corgi/corgi_side.png';
import corgiCelebrating from '../../assets/characters/corgi/corgi_excited.png';
import corgiSad from '../../assets/characters/corgi/corgi_sad.png';
import corgiSurprised from '../../assets/characters/corgi/corgi_surprised.png';
import corgiSleeping from '../../assets/characters/corgi/corgi_asleep.png';
import type { CharacterPose, CharacterSpecies } from '../types';

const characterAssets: Record<CharacterSpecies, Record<CharacterPose, string>> = {
  cat: {
    front: catFront,
    threeQuarter: catThreeQuarter,
    side: catSide,
    celebrating: catCelebrating,
    sad: catSad,
    surprised: catSurprised,
    sleeping: catSleeping,
  },
  corgi: {
    front: corgiFront,
    threeQuarter: corgiThreeQuarter,
    side: corgiSide,
    celebrating: corgiCelebrating,
    sad: corgiSad,
    surprised: corgiSurprised,
    sleeping: corgiSleeping,
  },
};

const preloadedAssets = new Set<string>();
const homePoses: CharacterPose[] = ['front', 'threeQuarter', 'side', 'celebrating', 'surprised', 'sleeping'];

interface CharacterProps {
  species: CharacterSpecies;
  pose: CharacterPose;
  appearanceVariant?: string;
  accessories?: readonly string[];
  label: string;
  className?: string;
}

export function Character({
  species,
  pose,
  appearanceVariant = 'default',
  accessories = [],
  label,
  className = '',
}: CharacterProps) {
  useEffect(() => {
    for (const homePose of homePoses) {
      const source = characterAssets[species][homePose];
      if (preloadedAssets.has(source)) continue;
      preloadedAssets.add(source);
      const image = new Image();
      image.decoding = 'async';
      image.src = source;
    }
  }, [species]);

  return (
    <img
      className={`character-art ${className}`}
      src={characterAssets[species][pose]}
      alt={label}
      data-species={species}
      data-appearance={appearanceVariant}
      data-accessories={accessories.join(',')}
      draggable={false}
    />
  );
}