import {
  BookOpen,
  Coffee,
  Film,
  Gamepad2,
  Heart,
  House,
  Moon,
  Mountain,
  Music2,
  PawPrint,
  Pizza,
  Plane,
  Sparkles,
  Star,
  Sun,
  TreePine,
  Utensils,
  Waves,
  type LucideIcon,
} from 'lucide-react';

export const pollOptionIcons = {
  heart: Heart,
  sun: Sun,
  moon: Moon,
  coffee: Coffee,
  food: Utensils,
  movie: Film,
  music: Music2,
  paw: PawPrint,
  pizza: Pizza,
  plane: Plane,
  book: BookOpen,
  game: Gamepad2,
  tree: TreePine,
  waves: Waves,
  mountain: Mountain,
  home: House,
  sparkle: Sparkles,
  star: Star,
} satisfies Record<string, LucideIcon>;

export type PollOptionIconName = keyof typeof pollOptionIcons;

export function PollOptionIcon({ name, size = 19 }: { name: PollOptionIconName; size?: number }) {
  const Icon = pollOptionIcons[name];
  return <Icon size={size} strokeWidth={2} aria-hidden="true" />;
}
