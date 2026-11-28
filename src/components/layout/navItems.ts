import type { AppRoute, LibraryTab } from '../../stores/useAppStore';
import type { SpotNavIconName } from '../ui/animated-icons/AnimatedNavIcon';

export interface SpotNavItem {
  id: Exclude<AppRoute, 'track-details'> & SpotNavIconName;
  label: string;
  shortcut?: string;
}

export const PRIMARY_NAV: SpotNavItem[] = [
  { id: 'home', label: 'Home', shortcut: 'Alt+1' },
  { id: 'library', label: 'Library', shortcut: 'Alt+2' },
  { id: 'playcards', label: 'PlayCards', shortcut: 'Alt+3' },
];

export const WORKSPACE_NAV: SpotNavItem[] = [
  { id: 'song-space', label: 'Song Space', shortcut: 'Alt+4' },
  { id: 'smart-sort', label: 'Smart Sort', shortcut: 'Alt+5' },
  { id: 'settings', label: 'Settings', shortcut: 'Alt+6' },
];

export interface LibraryBranchItem {
  id: LibraryTab;
  label: string;
}

export const LIBRARY_BRANCHES: LibraryBranchItem[] = [
  { id: 'tracks', label: 'All Tracks' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'queue', label: 'Queue' },
  { id: 'unavailable', label: 'Unavailable' },
];
