/** Text whose words can travel one by one to the next screen; see motion/morph.ts. */
export function Words({ of, name }: { of: string; name: string }) {
  return (
    <>
      {of.split(' ').map((word, i) => (
        <>
          {i > 0 && ' '}
          <span key={i} className="word" data-morph={`${name}-${i}`}>
            {word}
          </span>
        </>
      ))}
    </>
  );
}
