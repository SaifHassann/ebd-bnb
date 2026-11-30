export function Wordmark({ id }) {
  return (
    <span className="wordmark" aria-label="ebd bn'b">
      <span id={id}>
        {id === 'project-name' ? (
          'ebdnb'
        ) : (
          <>
            ebd bn<span className="apostrophe">{"'"}</span>b
          </>
        )}
      </span>
      <span className="wordmark-dot" aria-hidden="true">
        .
      </span>
    </span>
  );
}
