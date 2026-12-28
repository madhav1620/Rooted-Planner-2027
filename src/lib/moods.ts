import { Cloud, CloudLightning, CloudRain, CloudSun, Sun } from '@lucide/svelte';
export const MOODS = [[CloudLightning, 'Stormy'], [CloudRain, 'Low'], [Cloud, 'Okay'], [CloudSun, 'Good'], [Sun, 'Bright']] as const;
