'use client';

import { Loader2 } from 'lucide-react';

export function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  isDeleting,
  itemName = 'note',
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting?: boolean;
  itemName?: string;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border border-border bg-background p-4 shadow-2xl sm:p-5">
        <h2 className="font-display text-fluid-lg font-semibold text-foreground">Delete {itemName}?</h2>
        <p className="mt-2 text-fluid-sm text-muted-foreground">
          Are you sure you want to delete this {itemName}? This action cannot be undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-3 py-1.5 text-fluid-sm font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
