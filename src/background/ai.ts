/** Asks the owner's own AI, with the owner's own key, what to try next. */
import { creditsOf, partLabel, type Part } from '@/shared/journal';
import type { LibraryMediaPair, LLMProvider, MediaType, UserPreferences } from '@/shared/types';

export class AiError extends Error {}

interface Provider {
  name: string;
  listModels(key: string): Promise<string[]>;
  ask(key: string, model: string, prompt: string): Promise<string>;
}

async function request<T>(name: string, url: string, headers: Record<string, string>, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json', ...headers } : headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.ok) return (await res.json()) as T;
  if (res.status === 401 || res.status === 403) throw new AiError(`${name} did not accept that key.`);
  if (res.status === 429) throw new AiError(`${name} says you have reached your limit.`);
  if (res.status === 404) throw new AiError(`${name} no longer offers that model. Pick another in settings.`);
  throw new AiError(`${name} could not answer (${res.status}).`);
}

const MAX_ANSWER_TOKENS = 8000;

const PROVIDERS: Record<LLMProvider, Provider> = {
  anthropic: {
    name: 'Anthropic',
    async listModels(key) {
      const { data } = await request<{ data: { id: string }[] }>(
        this.name,
        'https://api.anthropic.com/v1/models?limit=100',
        anthropicHeaders(key),
      );
      return data.map(({ id }) => id); // Newest first.
    },
    async ask(key, model, prompt) {
      const { content } = await request<{ content: { type: string; text?: string }[] }>(
        this.name,
        'https://api.anthropic.com/v1/messages',
        anthropicHeaders(key),
        { model, max_tokens: MAX_ANSWER_TOKENS, messages: [{ role: 'user', content: prompt }] },
      );
      return content.map((block) => (block.type === 'text' ? block.text : '')).join('');
    },
  },
  openai: {
    name: 'OpenAI',
    async listModels(key) {
      const { data } = await request<{ data: { id: string; created: number }[] }>(
        this.name,
        'https://api.openai.com/v1/models',
        { Authorization: `Bearer ${key}` },
      );
      return data
        .filter(({ id }) => /^gpt-\d/.test(id) && !/audio|realtime|image|search|transcribe|tts|instruct|codex/.test(id))
        .sort((a, b) => b.created - a.created)
        .map(({ id }) => id);
    },
    async ask(key, model, prompt) {
      const { choices } = await request<{ choices: { message: { content: string } }[] }>(
        this.name,
        'https://api.openai.com/v1/chat/completions',
        { Authorization: `Bearer ${key}` },
        { model, messages: [{ role: 'user', content: prompt }] },
      );
      return choices[0]?.message.content ?? '';
    },
  },
  gemini: {
    name: 'Gemini',
    async listModels(key) {
      const { models } = await request<{ models: { name: string; supportedGenerationMethods?: string[] }[] }>(
        this.name,
        'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
        { 'x-goog-api-key': key },
      );
      return models
        .filter(({ name, supportedGenerationMethods: can }) => can?.includes('generateContent') && /\/gemini-\d/.test(name))
        .map(({ name }) => name.replace('models/', ''))
        .filter((id) => !/image|tts|audio|live|embedding|robotics|computer/.test(id))
        .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
    },
    async ask(key, model, prompt) {
      const { candidates } = await request<{ candidates?: { content?: { parts?: { text?: string }[] } }[] }>(
        this.name,
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { 'x-goog-api-key': key },
        { contents: [{ parts: [{ text: prompt }] }] },
      );
      return candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
    },
  },
};

function anthropicHeaders(key: string): Record<string, string> {
  return {
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
    // The key is the owner's and never leaves this device except to go to Anthropic.
    'anthropic-dangerous-direct-browser-access': 'true',
  };
}

/** The mid-priced family, which is plenty for this. The newest of anything if it is gone. */
const PREFERRED: Record<LLMProvider, RegExp> = {
  anthropic: /sonnet/,
  openai: /^gpt-[\d.]+$/,
  gemini: /^gemini-[\d.]+-flash$/,
};

export function listModels(provider: LLMProvider, key: string): Promise<string[]> {
  return PROVIDERS[provider].listModels(key);
}

export function defaultModel(provider: LLMProvider, models: string[]): string | undefined {
  return models.find((id) => PREFERRED[provider].test(id)) ?? models[0];
}

export interface Suggestion {
  title: string;
  year?: number;
  type: MediaType;
  why: string;
}

const describe = (parts: Part[] | undefined) => parts?.map((part) => partLabel(part).toLowerCase());

/** The journal as the AI sees it. The owner's own words go along only when they allow it. */
export function buildPrompt(journal: LibraryMediaPair[], withNotes: boolean, skip: string[]): string {
  const seen = journal
    .filter(({ library }) => library.userRating !== undefined || library.status === 'abandoned')
    .sort((a, b) => b.library.updatedAt - a.library.updatedAt)
    .slice(0, 150)
    .map(({ library, media }) => ({
      title: media.canonicalTitle,
      year: media.year ?? undefined,
      type: media.type,
      by: (media.type === 'book' ? creditsOf(media).writers : creditsOf(media).directors)?.slice(0, 2),
      score: library.userRating,
      loved: describe(library.loved),
      didNotWork: describe(library.missed),
      wouldGoBack: library.again,
      gaveUp: library.status === 'abandoned' || undefined,
      ...(withNotes ? { inTheirWords: library.notes?.slice(0, 600) } : {}),
    }));
  return `You recommend films, series and books to one devoted enthusiast. Below is their journal. Scores are out of 10 and are theirs alone.

<journal>
${JSON.stringify(seen)}
</journal>

<already_have>
${JSON.stringify([...journal.map(({ media }) => media.canonicalTitle), ...skip])}
</already_have>

Suggest 12 titles they do not have. Look for what connects the parts they loved: a cinematographer, a way of ending, a kind of silence. Reach past the obvious and across countries and decades. Ignore how popular a title is. If a film was made more than once, suggest the one that came first. Every title must be real.

For each, write "why" as one plain sentence under 110 characters, speaking to them as "you" and naming a title from their journal. No hype.

Answer with only a JSON array: [{"title": string, "year": number, "type": "movie" | "tv" | "book", "why": string}]`;
}

export function readSuggestions(answer: string): Suggestion[] {
  const from = answer.indexOf('[');
  const to = answer.lastIndexOf(']');
  let rows: unknown;
  try {
    rows = JSON.parse(answer.slice(from, to + 1));
  } catch {
    throw new AiError('The AI answered with something Subsume could not read. Try again.');
  }
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row: Partial<Suggestion> | null) =>
    row && typeof row.title === 'string' && typeof row.why === 'string' && ['movie', 'tv', 'book'].includes(row.type as string)
      ? [{ title: row.title, year: Number(row.year) || undefined, type: row.type as MediaType, why: row.why.slice(0, 200) }]
      : [],
  );
}

export async function suggest(
  prefs: UserPreferences,
  journal: LibraryMediaPair[],
  skip: string[],
): Promise<Suggestion[]> {
  const provider = prefs.llmProvider ?? 'anthropic';
  const key = prefs.llmApiKey;
  if (!key) throw new AiError('There is no AI key yet.');
  const model = prefs.llmModel || defaultModel(provider, await listModels(provider, key));
  if (!model) throw new AiError(`${PROVIDERS[provider].name} offers no model for this key.`);
  const prompt = buildPrompt(journal, prefs.llmReadsNotes ?? false, skip);
  return readSuggestions(await PROVIDERS[provider].ask(key, model, prompt));
}
