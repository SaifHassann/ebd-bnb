export function RouteError() {
  return (
    <main className="boot-state">
      <h1>We couldn’t open this page</h1>
      <p>Please reload to try again.</p>
      <a href="/" className="button button-primary">
        Back to explore
      </a>
    </main>
  );
}
