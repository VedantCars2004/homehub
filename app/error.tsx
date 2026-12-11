'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="app">
      <section className="surface" style={{ maxWidth: 520, margin: 'auto', padding: 35 }}>
        <div className="eyebrow">HOMEHUB</div>
        <h1 style={{ margin: '15px 0' }}>Let’s get you home.</h1>
        <p className="muted">
          Something interrupted this view. Your saved photos and local records have not been
          cleared.
        </p>
        <button className="button primary" style={{ marginTop: 25 }} onClick={reset}>
          Try again
        </button>
      </section>
    </main>
  );
}
