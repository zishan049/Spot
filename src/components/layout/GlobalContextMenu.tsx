import React from 'react';
import {
  Disc3,
  FolderOpen,
  Home,
  Layers,
  Library,
  ListMusic,
  Palette,
  PanelLeft,
  RefreshCw,
  Search,
  Settings,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '../ui/ContextMenu';

export const GlobalContextMenu: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useAppStore((s) => s.navigate);
  const openLibraryBranch = useAppStore((s) => s.openLibraryBranch);
  const openSearch = useAppStore((s) => s.openSearch);
  const toggleRightPanel = useAppStore((s) => s.toggleRightPanel);
  const rescanAll = useLibraryStore((s) => s.rescanAll);
  const hasSources = useLibraryStore((s) => s.sources.length > 0);
  const theme = useSettingsStore((s) => s.settings.theme);
  const navLayout = useSettingsStore((s) => s.settings.navLayout);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const toggleNavLayout = useSettingsStore((s) => s.toggleNavLayout);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-56">
        <ContextMenuLabel>Spot Workspace</ContextMenuLabel>
        <ContextMenuItem onSelect={() => navigate('home')}>
          <Home className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Home</span>
          <ContextMenuShortcut>Alt+1</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => openSearch()}>
          <Search className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Quick Search</span>
          <ContextMenuShortcut>Ctrl+K</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => openLibraryBranch('tracks')}>
          <Library className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Library</span>
          <ContextMenuShortcut>Alt+2</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => navigate('playcards')}>
          <Disc3 className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>PlayCards</span>
          <ContextMenuShortcut>Alt+3</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => toggleRightPanel('queue')}>
          <ListMusic className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Toggle Queue Drawer</span>
          <ContextMenuShortcut>Q</ContextMenuShortcut>
        </ContextMenuItem>

        <ContextMenuSeparator />

        <ContextMenuItem onSelect={() => navigate('song-space')}>
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Song Space</span>
          <ContextMenuShortcut>Alt+4</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => navigate('smart-sort')}>
          <Layers className="w-3.5 h-3.5" />
          <span>Smart Sort</span>
          <ContextMenuShortcut>Alt+5</ContextMenuShortcut>
        </ContextMenuItem>
        {hasSources && (
          <ContextMenuItem onSelect={() => void rescanAll()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rescan Folders</span>
          </ContextMenuItem>
        )}

        <ContextMenuSeparator />

        <ContextMenuItem onSelect={() => void toggleTheme()}>
          <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Switch to {theme === 'music' ? 'Spot Studio' : 'Spot Music'}</span>
          <ContextMenuShortcut>T</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void toggleNavLayout()}>
          <PanelLeft className="w-3.5 h-3.5" />
          <span>{navLayout === 'sidebar' ? 'Use Floating Navbar' : 'Use Sidebar'}</span>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => navigate('settings')}>
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
          <ContextMenuShortcut>Alt+6</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
};
