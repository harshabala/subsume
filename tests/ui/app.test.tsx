import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { MessageType, type MediaItem, type Shelf } from '@/shared/types';
import { App } from '@/ui/App';
import { NoticeProvider } from '@/ui/components/NoticeProvider';
import { DEFAULT_PREFS } from '@/background/storage';
import { entry, film } from '../fixtures/media';

const taste = { score: 8, personal: true, reason: 'Mann directed Thief. You gave it 9.' };
const media = (id: string, title: string): MediaItem =>
  film(id, { canonicalTitle: title, enrichedAt: 1, ratings: [{ provider: 'imdb', score: 7 }] });
const heat = media('wiki_Q1', 'Heat');
const thief = media('wiki_Q2', 'Thief');
const ali = media('wiki_Q3', 'Ali');
const emma: MediaItem = {
  ...media('openlibrary_work_OL1W', 'Emma'),
  type: 'book',
  authors: ['Jane Austen'],
  places: [{ name: 'Standard Ebooks', how: 'read', url: 'https://standardebooks.org/ebooks/jane-austen/emma' }],
};

let shelf: Shelf;
let sent: { type: MessageType; payload: Record<string, unknown> }[];
const payloads = (type: MessageType) => sent.filter((message) => message.type === type).map(({ payload }) => payload);

function reply(type: MessageType, payload: Record<string, never>): unknown {
  switch (type) {
    case MessageType.GET_SHELF:
      return shelf;
    case MessageType.GET_PICKS:
      return { items: [{ media: ali, taste }], from: 'taste' };
    case MessageType.GET_TITLE:
      return payload.media;
    case MessageType.GET_PREFERENCES:
      return DEFAULT_PREFS;
    case MessageType.SET_PREFERENCES:
      return { ...DEFAULT_PREFS, ...payload };
    case MessageType.GET_SYNC_STATUS:
      return { state: 'off' };
    case MessageType.SEARCH:
      return [ali];
    case MessageType.GET_REFLECTIONS:
      return [];
    case MessageType.REMOVE:
      return { library: entry(heat.id), reflections: [] };
    default:
      return { done: true };
  }
}

describe('the shelf', () => {
  beforeEach(async () => {
    // Everything lands at once, so the tests can follow what happens and not how it moves.
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    sent = [];
    shelf = {
      next: [
        { media: heat, library: entry(heat.id, { status: 'to-watch' }), taste },
        { media: emma, library: entry(emma.id, { status: 'to-watch' }), taste },
      ],
      seen: [{ media: thief, library: entry(thief.id, { userRating: 9, notes: 'Neon and rain.' }), taste }],
      rated: 1,
      samples: 0,
    };
    vi.mocked(chrome.runtime.sendMessage).mockImplementation(((message: never, done: (r: unknown) => void) => {
      const { type, payload } = message as { type: MessageType; payload: Record<string, never> };
      sent.push({ type, payload });
      done({ success: true, data: reply(type, payload) });
    }) as never);
    render(<NoticeProvider><App /></NoticeProvider>);
    await screen.findByRole('heading', { name: 'Heat' });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('starts at the best thing not yet seen, and says why', () => {
    expect(screen.getByText(taste.reason)).toBeVisible();
    expect(screen.getByText('Top of your shelf, and you have not seen it.')).toBeVisible();
  });

  it('is walked with the arrow keys, from what was seen to what is new', async () => {
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(await screen.findByRole('heading', { name: 'Thief' })).toBeVisible();
    expect(screen.getByText('Neon and rain.')).toBeVisible();
    fireEvent.keyDown(document.body, { key: '3' });
    expect(await screen.findByRole('heading', { name: 'Ali' })).toBeVisible();
  });

  it('turns a title over to be scored, and saves as it goes', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Seen it' }));
    const card = within(await screen.findByRole('dialog', { name: 'Heat' }));
    fireEvent.keyDown(card.getByRole('slider', { name: 'Your score' }), { key: 'End' });
    fireEvent.click(card.getByRole('button', { name: /^Music/ }));
    fireEvent.click(card.getByRole('button', { name: /^Music/ }));
    const words = card.getByPlaceholderText('A scene, a line, the walk home after.');
    fireEvent.input(words, { target: { value: 'The coffee scene.' } });
    fireEvent.blur(words);
    await waitFor(() =>
      expect(payloads(MessageType.SAVE_ENTRY).map(({ change }) => change)).toEqual([
        { status: 'watched' },
        { rating: 10 },
        { loved: ['music'], missed: [] },
        { loved: [], missed: ['music'] },
        { notes: 'The coffee scene.' },
      ]),
    );
  });

  it('keeps books in a room of their own, and says where one can be read', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Books' }));
    expect(await screen.findByRole('heading', { name: 'Emma' })).toBeVisible();
    expect(screen.getByRole('button', { name: /^Finished/ })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Read it free' })).toHaveAttribute('href', emma.places![0].url);
    fireEvent.click(screen.getByRole('button', { name: 'Read it' }));
    const book = within(await screen.findByRole('dialog', { name: 'Emma' }));
    expect(book.getByRole('link', { name: 'Read free on Standard Ebooks' })).toBeVisible();
    expect(book.getByRole('button', { name: 'Close the book' })).toBeVisible();
  });

  it('sorts by letter, keeps what was in front there, and jumps to what is typed', async () => {
    fireEvent.keyDown(document.body, { key: 'h' });
    const ruler = await screen.findByRole('slider', { name: 'Jump to' });
    expect(ruler).toHaveAttribute('aria-valuetext', 'H, Heat');
    fireEvent.keyDown(ruler, { key: 't' });
    expect(await screen.findByRole('heading', { name: 'Thief' })).toBeVisible();
    fireEvent.keyDown(ruler, { key: 'ArrowLeft' });
    expect(await screen.findByRole('heading', { name: 'Heat' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    expect(await screen.findByRole('heading', { name: 'Ali' })).toBeVisible();
    expect(screen.queryByRole('slider', { name: 'Jump to' })).toBeNull();
  });

  it('sorts by letter as soon as one is typed', async () => {
    fireEvent.keyDown(document.body, { key: 't' });
    expect(await screen.findByRole('heading', { name: 'Thief' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'A to Z' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('turns the tray for settings into the tray for search', async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    const tray = await screen.findByRole('dialog', { name: 'Settings' });
    fireEvent.click(screen.getByRole('button', { name: 'Search and add' }));
    expect(await screen.findByRole('dialog', { name: 'Search and add' })).toBe(tray);
  });

  it('takes a title off with a way back, not a question', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Seen it' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Take it off' }));
    await screen.findByText('Heat is off the shelf.');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(payloads(MessageType.PUT_BACK)).toHaveLength(1));
  });

  it('finds and adds a title without leaving the shelf', async () => {
    fireEvent.keyDown(document.body, { key: '/' });
    const tray = within(await screen.findByRole('dialog', { name: 'Search and add' }));
    fireEvent.input(tray.getByRole('textbox'), { target: { value: 'ali' } });
    fireEvent.click(await tray.findByRole('button', { name: 'Add Ali' }));
    await waitFor(() => expect(payloads(MessageType.KEEP)).toEqual([expect.objectContaining({ media: ali })]));
  });

  it('puts a dismissed pick out of sight and remembers it', async () => {
    fireEvent.keyDown(document.body, { key: '3' });
    fireEvent.click(await screen.findByRole('button', { name: 'Not for me' }));
    expect(await screen.findByRole('heading', { name: 'Nothing new tonight.' })).toBeVisible();
    expect(payloads(MessageType.DISMISS_PICK)).toEqual([{ mediaId: ali.id }]);
  });

  it('keeps where things are saved, and the samples, to the settings', async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    expect(screen.queryByText(/are samples/)).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: /Google Drive.*Only on this device/s }));
    expect(await screen.findByRole('button', { name: 'Connect Google Drive' })).toBeVisible();
  });
});
