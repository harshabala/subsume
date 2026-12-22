import { h } from 'preact';
import { render } from 'preact';
import { describe, it, expect, vi } from 'vitest';
import { EmotionalSliders } from '@/ui/components/EmotionalSliders';
import { EmotionalWeatherChart } from '@/ui/components/EmotionalWeatherChart';
import { EmptyState } from '@/ui/components/EmptyState';
import { DEFAULT_EMOTIONS } from '@/shared/emotions';
import type { LibraryItem } from '@/shared/types';

describe('EmotionalSliders', () => {
  it('renders four accessible sliders', () => {
    const container = document.createElement('div');
    render(
      <EmotionalSliders
        values={DEFAULT_EMOTIONS}
        onChange={vi.fn()}
        idPrefix="test"
      />,
      container,
    );

    const sliders = container.querySelectorAll('[role="slider"]');
    expect(sliders.length).toBe(4);
    expect(sliders[0].getAttribute('aria-valuenow')).toBe('50');
  });
});

describe('EmotionalWeatherChart', () => {
  it('renders empty state without emotional logs', () => {
    const container = document.createElement('div');
    const item: LibraryItem = {
      mediaId: 'media_1',
      status: 'watched',
      addedAt: 1,
      updatedAt: 1,
    };

    render(<EmotionalWeatherChart items={[item]} />, container);
    expect(container.textContent).toContain('Say how a title felt');
  });

  it('renders chart legend when emotional data exists', () => {
    const container = document.createElement('div');
    const item: LibraryItem = {
      mediaId: 'media_1',
      status: 'watched',
      addedAt: 1,
      updatedAt: 1,
      awe: 70,
      melancholy: 40,
      tension: 55,
      warmth: 80,
    };

    render(<EmotionalWeatherChart items={[item]} />, container);
    expect(container.querySelector('svg')).toBeTruthy();
    expect(container.textContent).toContain('70 on average');
  });
});

describe('EmptyState', () => {
  it('says what is missing and why', () => {
    const container = document.createElement('div');
    render(<EmptyState title="Nothing here yet">Save a title to begin.</EmptyState>, container);
    expect(container.querySelector('h2')?.textContent).toBe('Nothing here yet');
    expect(container.textContent).toContain('Save a title to begin.');
    expect(container.querySelector('button')).toBeNull();
  });

  it('renders a clear-filters action when provided', () => {
    const container = document.createElement('div');
    let clicked = false;
    render(
      <EmptyState
        title="No titles match"
        actions={[{ label: 'Clear filters', onClick: () => (clicked = true) }]}
      />,
      container,
    );
    const btn = container.querySelector('button');
    expect(btn?.textContent).toContain('Clear filters');
    btn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(clicked).toBe(true);
  });
});
