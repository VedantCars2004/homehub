'use client';
import { useState } from 'react';
import { Music2, ArrowUpRight, Plus, Pencil, Trash2, Headphones, Maximize2 } from 'lucide-react';
import { useHub } from '../lib/store';
import { safeURL, type Playlist } from '../lib/model';
import { AddButton, Empty, External, IconButton, Modal, SectionHeading } from './ui';
export function Music({
  compact = false,
  onExpand,
  onImmersive,
}: {
  compact?: boolean;
  onExpand?: () => void;
  onImmersive?: () => void;
}) {
  const { state, setState } = useHub();
  const [editor, setEditor] = useState<Playlist | null>(null),
    [error, setError] = useState('');
  function create() {
    setError('');
    setEditor({ id: crypto.randomUUID(), title: '', url: '', artwork: '', color: 'ocean' });
  }
  if (compact)
    return (
      <>
        <div className="widget-top">
          <span className="widget-label">
            <Music2 size={16} />
            Your soundtrack
          </span>
          <IconButton label="Open music page" onClick={onExpand}>
            <ArrowUpRight size={16} />
          </IconButton>
        </div>
        <div className="music-widget-body">
          <div className="music-art">
            <Music2 size={29} strokeWidth={1.5} />
          </div>
          <div>
            <small>AMAZON MUSIC</small>
            <h3>A little background joy.</h3>
            <External href={state.playlists[0]?.url || 'https://music.amazon.com/'}>
              {state.playlists[0]?.title || 'Open your music'}
            </External>
          </div>
        </div>
      </>
    );
  return (
    <div className="page-content">
      <SectionHeading eyebrow="Set the tone for your day" title="Your soundtrack">
        <button className="button subtle" onClick={onImmersive}>
          <Maximize2 size={17} />
          Music mode
        </button>
        <AddButton onClick={create}>Add playlist</AddButton>
      </SectionHeading>
      <section className="music-hero">
        <div className="music-hero-art">
          <Headphones size={83} strokeWidth={1.1} />
          <span className="vinyl-line" />
          <span className="vinyl-line second" />
        </div>
        <div>
          <span className="eyebrow">AT HOME WITH AMAZON MUSIC</span>
          <h2>
            Every room has
            <br />a soundtrack.
          </h2>
          <p>
            Your favorites, one tap away. Open a playlist in Amazon Music and let the day find its
            rhythm.
          </p>
          <External href="https://music.amazon.com/" className="button primary">
            Open Amazon Music
          </External>
        </div>
      </section>
      <div className="list-heading">
        <h2>On your rotation</h2>
        <span className="muted">{state.playlists.length} shortcuts</span>
      </div>
      {state.playlists.length ? (
        <div className="playlist-grid">
          {state.playlists.map((p) => (
            <article className="playlist-card" key={p.id}>
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className={'playlist-art ' + p.color}
                aria-label={'Open ' + p.title + ' in Amazon Music'}
              >
                {p.artwork ? (
                  <img
                    src={p.artwork}
                    alt={p.title}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Music2 size={43} strokeWidth={1.2} />
                )}
                <span className="playlist-launch">
                  <ArrowUpRight size={22} />
                </span>
              </a>
              <div className="playlist-details">
                <div>
                  <h3>{p.title}</h3>
                  <small>Amazon Music playlist</small>
                </div>
                <IconButton
                  label={'Edit ' + p.title}
                  onClick={() => {
                    setError('');
                    setEditor(p);
                  }}
                >
                  <Pencil size={15} />
                </IconButton>
                <IconButton
                  label={'Remove ' + p.title}
                  onClick={() =>
                    setState((s) => ({ ...s, playlists: s.playlists.filter((x) => x.id !== p.id) }))
                  }
                >
                  <Trash2 size={15} />
                </IconButton>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="surface">
          <Empty
            icon={<Music2 size={32} />}
            title="Keep your favorites close."
            description="Copy a playlist’s share link from Amazon Music, then add it here."
          >
            <button className="button subtle" onClick={create}>
              <Plus size={16} />
              Add your first playlist
            </button>
          </Empty>
        </section>
      )}
      <div className="music-explanation">
        <Headphones size={22} />
        <div>
          <h3>Music in its own space.</h3>
          <p>
            Amazon Music opens in its app or website. After starting playback, swipe down from the
            top-right of your iPad to control it in Control Center, then return to HomeHub. Amazon’s
            playback API is a{' '}
            <a
              href="https://developer.amazon.com/docs/music/API_web_LWA.html"
              target="_blank"
              rel="noreferrer"
            >
              restricted beta
            </a>
            ; HomeHub does not access your account or show playback controls.
          </p>
        </div>
      </div>
      {editor && (
        <Modal
          title={
            state.playlists.some((p) => p.id === editor.id)
              ? 'Edit playlist shortcut'
              : 'Add playlist shortcut'
          }
          onClose={() => setEditor(null)}
        >
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              const url = safeURL(editor.url, true),
                artwork = editor.artwork ? safeURL(editor.artwork) : '';
              if (!url) {
                setError(
                  'Use an HTTPS Amazon Music share link (music.amazon.com or your regional Amazon Music domain).',
                );
                return;
              }
              if (editor.artwork && !artwork) {
                setError('Artwork must be an HTTPS image URL.');
                return;
              }
              const playlist = { ...editor, title: editor.title.trim(), url, artwork };
              setState((s) => ({
                ...s,
                playlists: s.playlists.some((p) => p.id === playlist.id)
                  ? s.playlists.map((p) => (p.id === playlist.id ? playlist : p))
                  : [...s.playlists, playlist],
              }));
              setEditor(null);
            }}
          >
            <label>
              Playlist name
              <input
                required
                autoFocus
                maxLength={100}
                value={editor.title}
                onChange={(e) => setEditor({ ...editor, title: e.target.value })}
              />
            </label>
            <label>
              Amazon Music share URL
              <input
                required
                type="url"
                placeholder="https://music.amazon.com/playlists/…"
                value={editor.url}
                onChange={(e) => setEditor({ ...editor, url: e.target.value })}
              />
            </label>
            <label>
              Artwork URL (optional)
              <input
                type="url"
                placeholder="https://…"
                value={editor.artwork}
                onChange={(e) => setEditor({ ...editor, artwork: e.target.value })}
              />
            </label>
            <label>
              Cover color
              <select
                value={editor.color}
                onChange={(e) => setEditor({ ...editor, color: e.target.value })}
              >
                {['ocean', 'sage', 'rose', 'amber'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {error && (
              <p role="alert" className="danger-text">
                {error}
              </p>
            )}
            <button className="button primary">Save shortcut</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
