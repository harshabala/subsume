import { h, render } from 'preact';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Recommendations } from '@/ui/pages/Recommendations';
import { Search } from '@/ui/pages/Search';
import { NewReleases } from '@/ui/pages/NewReleases';

vi.mock('@/ui/components/RecommendationMediaCard', () => ({
  RecommendationMediaCard: () => <div class="media-card">Mock Card</div>
}));

vi.mock('@/ui/components/RecommendationAiCard', () => ({
  RecommendationAiCard: () => <div class="sanctuary-ai-card">Mock AI Card</div>
}));

describe('Discovery pages', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('titles Recommendations', () => {
    render(<Recommendations />, container);
    expect(container.querySelector('.page-title')?.textContent).toContain('Recommendations');
  });

  it('titles Search', () => {
    render(<Search />, container);
    expect(container.querySelector('.page-title')?.textContent).toContain('Search');
  });

  it('titles Now Showing', () => {
    render(<NewReleases />, container);
    expect(container.querySelector('.page-title')?.textContent).toContain('Now Showing');
  });
});
