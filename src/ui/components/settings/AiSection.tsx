import { useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { CURATOR_JOURNEY_COPY, DEFAULT_PROMPTS } from '@/shared/prompts';
import { MessageType, type UserPreferences } from '@/shared/types';
import { Group, KeyField, Toggle, type SectionProps } from './fields';

type PromptField =
  | 'llmCuratorSystemPrompt'
  | 'llmPromptRecommendation'
  | 'llmPromptDigest'
  | 'llmPromptGrouping';

const PROMPTS: { field: PromptField; label: string; fallback: string }[] = [
  {
    field: 'llmCuratorSystemPrompt',
    label: 'Who the curator is',
    fallback: DEFAULT_PROMPTS.curatorSystem,
  },
  {
    field: 'llmPromptRecommendation',
    label: 'How to recommend',
    fallback: DEFAULT_PROMPTS.recommendation,
  },
  {
    field: 'llmPromptDigest',
    label: 'How to choose from new releases',
    fallback: DEFAULT_PROMPTS.digest,
  },
  {
    field: 'llmPromptGrouping',
    label: 'How to group picks by what you have finished',
    fallback: DEFAULT_PROMPTS.grouping,
  },
];

export function AiSection({ prefs, set }: SectionProps) {
  return (
    <>
      <Group
        title="Recommendations"
        lead="Uses your ratings, reflections, and wishlist to suggest titles, through an AI provider you choose and pay."
      >
        <Toggle checked={prefs.llmEnabled} onChange={(on) => set('llmEnabled', on)}>
          Recommend with AI
        </Toggle>
        {prefs.llmEnabled && (
          <>
            <label className="field">
              Provider
              <select
                value={prefs.llmProvider || 'openai'}
                onChange={(e) =>
                  set('llmProvider', e.currentTarget.value as UserPreferences['llmProvider'])
                }
              >
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="gemini">Google Gemini</option>
              </select>
            </label>
            <KeyField
              label="API key"
              value={prefs.llmApiKey}
              onChange={(key) => set('llmApiKey', key)}
            />
            <KeyField
              label="Second key (optional)"
              value={prefs.llmSecondaryApiKey}
              onChange={(key) => set('llmSecondaryApiKey', key)}
            >
              Used when the first one fails.
            </KeyField>
          </>
        )}
      </Group>

      <Group id="ai-curator" title={CURATOR_JOURNEY_COPY.headline}>
        <ol className="settings-steps">
          {CURATOR_JOURNEY_COPY.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {PROMPTS.map(({ field, label, fallback }) => (
          <div key={field} className="field">
            <label className="field">
              {label}
              <textarea
                rows={6}
                value={prefs[field] ?? ''}
                placeholder={fallback}
                onInput={(e) => set(field, e.currentTarget.value)}
              />
            </label>
            {prefs[field] && (
              <button type="button" className="btn btn--text" onClick={() => set(field, '')}>
                Use the original
              </button>
            )}
          </div>
        ))}
        <PromptPreview />
      </Group>
    </>
  );
}

/** Exactly what would be sent, built from the saved settings. */
function PromptPreview() {
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await sendMessage<
        Record<string, never>,
        { systemPrompt: string; userPrompt: string }
      >(MessageType.GET_CURATOR_PROMPT_PREVIEW, {});
      if (!data) throw new Error('No preview came back');
      setPreview(`${data.systemPrompt}\n\n${data.userPrompt}`);
    } catch (err) {
      console.error('[Subsume] Curator preview failed:', err);
      setPreview('The preview could not be built. Save your settings and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="field">
      <button type="button" className="btn" disabled={loading} onClick={() => void load()}>
        {loading ? 'Building…' : 'Show what gets sent'}
      </button>
      {preview && <pre className="settings-pre">{preview}</pre>}
    </div>
  );
}
