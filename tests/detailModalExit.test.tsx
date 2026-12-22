import { h } from 'preact';
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DetailModal } from '@/ui/components/DetailModal';
import type { LibraryItem, MediaItem } from '@/shared/types';

const MEDIA: MediaItem = {
  id: 'media_exit_1',
  canonicalTitle: 'In the Mood for Love',
  type: 'movie',
  year: 2000,
  genres: ['Romance', 'Drama'],
  ratings: [],
  providers: [],
  posterUrl: 'https://example.com/poster.jpg',
};

const LIBRARY_WATCHED: LibraryItem = {
  mediaId: MEDIA.id,
  status: 'watched',
  addedAt: 1,
  updatedAt: 1,
  userRating: 5,
  ratingHistory: [{ rating: 5, at: 1 }],
};

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function renderModal(onClose = vi.fn()) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    render(<DetailModal media={MEDIA} onClose={onClose} />, container);
  });
  const dialog = container.querySelector('dialog') as HTMLDialogElement;
  return { container, dialog, onClose };
}

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('DetailModal exit', () => {
  it('closes from its button', async () => {
    const { container, dialog, onClose } = renderModal();
    act(() => (container.querySelector('.dialog-close') as HTMLButtonElement).click());
    expect(dialog.open).toBe(false);
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes from the backdrop, but not from its own contents', async () => {
    const { container, dialog, onClose } = renderModal();
    act(() => (container.querySelector('.detail-title') as HTMLElement).click());
    expect(dialog.open).toBe(true);
    act(() => dialog.click());
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays mounted until it has faded out', async () => {
    let finish = () => {};
    const finished = new Promise<void>((resolve) => (finish = resolve));
    vi.spyOn(HTMLElement.prototype, 'getAnimations').mockReturnValue([
      { finished } as unknown as Animation,
    ]);
    const { dialog, onClose } = renderModal();
    act(() => dialog.close());
    await settle();
    expect(onClose).not.toHaveBeenCalled();
    finish();
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('DetailModal rating slider commit-on-release', () => {
  it('does not call onUpdateRating on intermediate input steps; commits once on pointerup', () => {
    const onUpdateRating = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);

    act(() => {
      render(
        <DetailModal
          media={MEDIA}
          libraryItem={LIBRARY_WATCHED}
          onClose={vi.fn()}
          onUpdateRating={onUpdateRating}
        />,
        container,
      );
    });

    const slider = container.querySelector(
      '[data-testid="detail-rating-slider"]',
    ) as HTMLInputElement;
    expect(slider).toBeTruthy();
    expect(slider.value).toBe('5');

    // Simulate multi-step drag: 5 → 6 → 7 → 8 → 9 (onInput only)
    for (const step of [6, 7, 8, 9]) {
      act(() => {
        slider.value = String(step);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }

    expect(onUpdateRating).not.toHaveBeenCalled();
    expect(slider.value).toBe('9');
    expect(container.querySelector('output')?.textContent).toMatch(/9/);

    act(() => {
      slider.dispatchEvent(new Event('pointerup', { bubbles: true }));
    });

    expect(onUpdateRating).toHaveBeenCalledTimes(1);
    expect(onUpdateRating).toHaveBeenCalledWith(9);

    // Blur after release must not double-commit
    act(() => {
      slider.dispatchEvent(new Event('blur', { bubbles: true }));
    });
    expect(onUpdateRating).toHaveBeenCalledTimes(1);
  });

  it('does not commit when release leaves rating unchanged', () => {
    const onUpdateRating = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);

    act(() => {
      render(
        <DetailModal
          media={MEDIA}
          libraryItem={LIBRARY_WATCHED}
          onClose={vi.fn()}
          onUpdateRating={onUpdateRating}
        />,
        container,
      );
    });

    const slider = container.querySelector(
      '[data-testid="detail-rating-slider"]',
    ) as HTMLInputElement;
    expect(slider).toBeTruthy();

    act(() => {
      slider.dispatchEvent(new Event('pointerup', { bubbles: true }));
    });

    expect(onUpdateRating).not.toHaveBeenCalled();
  });
});

describe('DetailModal notes debounce flush on unmount/close', () => {
  /** Preact controlled textarea: set value then fire input (onChange maps to input). */
  function typeNotes(textarea: HTMLTextAreaElement, value: string) {
    act(() => {
      textarea.focus();
      textarea.value = value;
      textarea.dispatchEvent(new InputEvent('input', { bubbles: true, data: value }));
    });
  }

  it('flushes pending notes when modal unmounts before debounce fires', () => {
    const onUpdateNotes = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);

    act(() => {
      render(
        <DetailModal
          media={MEDIA}
          libraryItem={LIBRARY_WATCHED}
          onClose={vi.fn()}
          onUpdateNotes={onUpdateNotes}
        />,
        container,
      );
    });

    const textarea = container.querySelector(
      `#detail-notes-${MEDIA.id}`,
    ) as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();

    typeNotes(textarea, 'Afterglow that must not be lost');

    expect(onUpdateNotes).not.toHaveBeenCalled();

    // Unmount mid-debounce (simulates parent removing modal before 500ms)
    act(() => {
      render(null, container);
    });

    expect(onUpdateNotes).toHaveBeenCalledTimes(1);
    expect(onUpdateNotes).toHaveBeenCalledWith(
      'Afterglow that must not be lost',
      '',
      '',
      expect.any(Object),
    );
  });

  it('saves what was just typed when the window is closed at once', async () => {
    const onUpdateNotes = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);

    // As the pages do it: closing takes the window away.
    function Host() {
      const [open, setOpen] = useState(true);
      return open ? (
        <DetailModal
          media={MEDIA}
          libraryItem={LIBRARY_WATCHED}
          onClose={() => setOpen(false)}
          onUpdateNotes={onUpdateNotes}
        />
      ) : null;
    }
    act(() => render(<Host />, container));

    typeNotes(
      container.querySelector(`#detail-notes-${MEDIA.id}`) as HTMLTextAreaElement,
      'Closed before save timer',
    );
    act(() => (container.querySelector('.dialog-close') as HTMLButtonElement).click());
    await settle();

    expect(container.querySelector('dialog')).toBeNull();
    expect(onUpdateNotes).toHaveBeenCalledTimes(1);
    expect(onUpdateNotes.mock.calls[0]![0]).toBe('Closed before save timer');
  });
});
