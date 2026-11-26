import type { AppSettings } from '../types';
import { useAppStore, type FullPlayerTab } from './useAppStore';
import { useLibraryStore } from './useLibraryStore';
import { usePlayCardsStore } from './usePlayCardsStore';

const VALID_FULL_TABS = new Set<FullPlayerTab>(['queue', 'lyrics', 'credits', 'details']);
const VALID_SORT_FIELDS = new Set([
  'title',
  'artist',
  'album',
  'date_added',
  'duration',
  'file_size',
]);

/**
 * Restores all workspace, navigation, library sort/filter, and PlayCard preferences
 * loaded from SQLite into the active client stores cleanly without circular imports.
 */
export function hydrateStoresFromSettings(settings: AppSettings): void {
  useAppStore.getState().hydrateFromSettings(settings);

  const sortBy = VALID_SORT_FIELDS.has(settings.librarySortBy)
    ? (settings.librarySortBy as NonNullable<
        ReturnType<typeof useLibraryStore.getState>['filter']['sortBy']
      >)
    : 'title';
  const order = settings.librarySortOrder === 'desc' ? 'desc' : 'asc';

  useLibraryStore.setState((s) => ({
    filter: {
      ...s.filter,
      sortBy,
      order,
    },
  }));

  if (settings.selectedPlayCardId) {
    usePlayCardsStore.setState({ selectedId: settings.selectedPlayCardId });
  }

  if (VALID_FULL_TABS.has(settings.fullPlayerTab as FullPlayerTab)) {
    useAppStore.setState({ fullPlayerTab: settings.fullPlayerTab as FullPlayerTab });
  }
}

