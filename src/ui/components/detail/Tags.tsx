import { Icon } from '../icons';

const SUGGESTED = ['Rewatchable', 'Festival', 'Criterion', 'Silent era', 'Comfort watch'];

interface TagsProps {
  id: string;
  tags: string[];
  /** The suggestions are all about films and series. */
  suggest: boolean;
  onChange: (tags: string[]) => void;
}

export function Tags({ id, tags, suggest, onChange }: TagsProps) {
  const add = (tag: string) => {
    if (tag && !tags.includes(tag)) onChange([...tags, tag]);
  };
  const suggestions = suggest ? SUGGESTED.filter((tag) => !tags.includes(tag)) : [];

  return (
    <section className="detail-section">
      <h3>
        <label for={id}>Tags</label>
      </h3>
      {tags.length > 0 && (
        <ul className="chips">
          {tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                className="chip"
                aria-label={`Remove tag ${tag}`}
                onClick={() => onChange(tags.filter((t) => t !== tag))}
              >
                {tag}
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        type="text"
        placeholder="Type a tag and press Enter"
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          add(e.currentTarget.value.trim());
          e.currentTarget.value = '';
        }}
      />
      {suggestions.length > 0 && (
        <div className="chips" role="group" aria-label="Suggested tags">
          {suggestions.map((tag) => (
            <button key={tag} type="button" className="chip" onClick={() => add(tag)}>
              Add {tag.toLowerCase()}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
