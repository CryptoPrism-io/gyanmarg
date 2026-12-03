// Level pictures as plates. Its own module, so only the screens that show them carry the 1,300 URLs.
import { byName, coverPlate, type Theme, type Urls } from './plates';

const levels = byName(import.meta.glob('../assets/plates/levels/*.webp', { eager: true, query: '?url', import: 'default' }) as Urls);

/** A level's own picture, or its module's cover when the level has none. */
export const levelPlate = (levelId: string, moduleId: string, theme: Theme): string => levels[`${levelId}-${theme}`] ?? coverPlate(moduleId, theme);
