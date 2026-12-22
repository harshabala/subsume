/** The books a new shelf starts with. The ids are Open Library's, so a search finds the same ones. */
import type { LibraryItem, MediaItem } from '../shared/types';

type Row = [work: string, title: string, author: string, year: number, cover: number, pages: number, genres: string[], score?: number, note?: string];

const ROWS: Row[] = [
  ['OL893414W', 'Dune', 'Frank Herbert', 1965, 11481354, 604, ['Science fiction'], 9, 'The politics hold up better than the worms, and the worms hold up fine.'],
  ['OL1992198W', 'In Cold Blood', 'Truman Capote', 1965, 228066, 352, ['True crime'], 9, 'You know how it ends on page one and it does not help.'],
  ['OL1052133W', 'The God of Small Things', 'Arundhati Roy', 1997, 10513792, 356, ['Fiction', 'Drama'], 8.5, 'I read the last chapter twice and then sat there for a while.'],
  ['OL457179W', "Midnight's Children", 'Salman Rushdie', 1981, 8346713, 580, ['Fiction', 'History'], 8],
  ['OL872932W', 'Siddhartha', 'Hermann Hesse', 1922, 6562535, 139, ['Fiction', 'Philosophy'], 7.5],
  ['OL356672W', 'Ponniyin Selvan', 'Kalki', 1955, 6684525, 720, ['Fiction', 'History']],
  ['OL59800W', 'The Left Hand of Darkness', 'Ursula K. Le Guin', 1969, 10618463, 304, ['Science fiction']],
  ['OL450063W', 'Frankenstein', 'Mary Shelley', 1818, 14810195, 240, ['Horror', 'Science fiction']],
  ['OL21502115W', 'The White Tiger', 'Aravind Adiga', 2008, 10497892, 320, ['Fiction', 'Crime']],
  ['OL66554W', 'Pride and Prejudice', 'Jane Austen', 1813, 15269716, 351, ['Fiction', 'Romance']],
  ['OL318479W', 'Train to Pakistan', 'Khushwant Singh', 1956, 568646, 206, ['Fiction', 'History']],
  ['OL17075811W', 'Sapiens', 'Yuval Noah Harari', 2011, 8634250, 456, ['History']],
  ['OL20718447W', 'Malgudi Days', 'R. K. Narayan', 1982, 7981639, 246, ['Fiction']],
  ['OL1317211W', 'Meditations', 'Marcus Aurelius', 180, 211529, 204, ['Philosophy']],
];

export const SEED_BOOKS: MediaItem[] = ROWS.map(([work, title, author, year, cover, pages, genres]) => ({
  id: `openlibrary_work_${work}`,
  canonicalTitle: title,
  type: 'book',
  year,
  genres,
  ratings: [],
  providers: [{ provider: 'openlibrary', externalId: work, url: `https://openlibrary.org/works/${work}` }],
  posterUrl: `https://covers.openlibrary.org/b/id/${cover}-L.jpg`,
  authors: [author],
  pageCount: pages,
}));

const DAY = 86_400_000;

export const seedBookEntries = (now = Date.now()): LibraryItem[] =>
  ROWS.map(([work, , , , , , , score, notes], i) => ({
    mediaId: `openlibrary_work_${work}`,
    sample: true,
    status: score ? 'watched' : 'to-watch',
    addedAt: now - (i + 1) * DAY,
    updatedAt: now - (i + 1) * DAY,
    ...(score && { userRating: score }),
    ...(notes && { notes }),
  }));
