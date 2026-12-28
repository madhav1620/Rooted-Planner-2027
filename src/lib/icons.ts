import { Activity, BookOpen, Droplet, Dumbbell, Flag, GlassWater, Leaf, ListChecks, MessagesSquare, Mic, Moon, Repeat2, Salad, Scale, Timer, Utensils } from '@lucide/svelte';
import type { Key } from './insight';
import type { HabitKind } from './logic';

export const ICON: Record<Key, typeof Moon> = { tasks: ListChecks, habits: Repeat2, water: GlassWater, food: Utensils, sleep: Moon, journal: Mic, focus: Timer, workout: Dumbbell, weight: Scale, hr: Activity, glucose: Droplet, goals: Flag };
export const HABIT: Record<HabitKind, typeof Moon> = { workout: Dumbbell, food: Salad, social: MessagesSquare, study: BookOpen, other: Leaf };
