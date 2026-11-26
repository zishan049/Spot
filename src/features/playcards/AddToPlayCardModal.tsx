import React, { useState } from 'react';
import { Disc3, Plus, X } from 'lucide-react';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';

export const AddToPlayCardModal: React.FC = () => {
  const {
    playcards,
    addModalTrackIds,
    closeAddToPlayCardModal,
    addTracksToPlayCard,
    createPlayCard,
  } = usePlayCardsStore();

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  if (!addModalTrackIds || addModalTrackIds.length === 0) return null;

  const handleSelect = async (playcardId: string) => {
    await addTracksToPlayCard(playcardId, addModalTrackIds);
    closeAddToPlayCardModal();
  };

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await createPlayCard(newName.trim());
    if (created) {
      await addTracksToPlayCard(created.id, addModalTrackIds);
      setNewName('');
      setCreating(false);
      closeAddToPlayCardModal();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add to PlayCard"
      className="fixed inset-0 z-[65] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-5 space-y-4 shadow-[var(--shadow-elevated)]">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold">
            Add {addModalTrackIds.length === 1 ? 'track' : `${addModalTrackIds.length} tracks`} to PlayCard
          </h3>
          <button
            type="button"
            onClick={closeAddToPlayCardModal}
            aria-label="Close"
            className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {playcards.length > 0 && (
          <ul className="max-h-56 overflow-y-auto space-y-1.5">
            {playcards.map((pc) => (
              <li key={pc.id}>
                <button
                  type="button"
                  onClick={() => void handleSelect(pc.id)}
                  className="w-full px-3 py-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center justify-between text-left text-sm cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-medium truncate">
                    <Disc3 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <span className="truncate">{pc.name}</span>
                  </span>
                  <span className="text-xs text-[var(--text-muted)] shrink-0">
                    {pc.trackCount} tracks
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {creating || playcards.length === 0 ? (
          <form onSubmit={(e) => void handleCreateAndAdd(e)} className="space-y-3 pt-1">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New PlayCard name..."
              autoFocus
              className="w-full px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-base)] text-sm"
            />
            <div className="flex justify-end gap-2">
              {playcards.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] text-xs cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={!newName.trim()}
                className="px-4 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Create & Add
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="w-full py-2.5 rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[var(--accent)]" />
            <span>Create New PlayCard</span>
          </button>
        )}
      </div>
    </div>
  );
};
