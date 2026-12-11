'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Images,
  Upload,
  Maximize2,
  Trash2,
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ImagePlus,
  X,
} from 'lucide-react';
import { useHub } from '../lib/store';
import { importPhoto, removePhotos } from '../lib/photos';
import { IconButton, Empty, SectionHeading } from './ui';
export function useSlideshow(initialId?: string) {
  const { photos, state } = useHub();
  const [index, setIndex] = useState(() =>
      Math.max(
        0,
        photos.findIndex((p) => p.id === initialId),
      ),
    ),
    [paused, setPaused] = useState(false);
  function next(direction = 1) {
    setIndex((i) =>
      state.settings.shuffle && photos.length > 1
        ? (i + 1 + Math.floor(Math.random() * (photos.length - 1))) % photos.length
        : (((i + direction) % Math.max(1, photos.length)) + photos.length) %
          Math.max(1, photos.length),
    );
  }
  useEffect(() => {
    if (paused || photos.length < 2) return;
    const timer = setInterval(
      () =>
        setIndex((i) =>
          state.settings.shuffle
            ? (i + 1 + Math.floor(Math.random() * (photos.length - 1))) % photos.length
            : (i + 1) % photos.length,
        ),
      state.settings.slide * 1000,
    );
    return () => clearInterval(timer);
  }, [paused, photos.length, state.settings.slide, state.settings.shuffle]);
  return {
    photo: photos[index % Math.max(1, photos.length)] || null,
    index,
    next,
    paused,
    setPaused,
  };
}
export function PhotoImage({
  url,
  alt,
  fit = 'cover',
  blur = false,
}: {
  url: string;
  alt: string;
  fit?: 'contain' | 'cover';
  blur?: boolean;
}) {
  const [previous, setPrevious] = useState(url);
  useEffect(() => {
    const timer = setTimeout(() => setPrevious(url), 900);
    return () => clearTimeout(timer);
  }, [url]);
  return (
    <div className={'photo-image ' + (blur ? 'blur-backdrop' : '')}>
      {blur && <div className="photo-blur" style={{ backgroundImage: `url("${url}")` }} />}
      {previous !== url && (
        <img className="photo-previous" src={previous} alt="" style={{ objectFit: fit }} />
      )}
      <img key={url} className="photo-current" src={url} alt={alt} style={{ objectFit: fit }} />
    </div>
  );
}
export function PhotoWidget({
  onExpand,
  onImport,
}: {
  onExpand: () => void;
  onImport: () => void;
}) {
  const { photos, state } = useHub();
  const { photo, next } = useSlideshow();
  return (
    <div className="photo-widget">
      <PhotoImage
        url={photo?.url || '/landscape.jpg'}
        alt={photo?.name || 'A quiet lake below the mountains'}
        fit={photo ? state.settings.photoFit : 'cover'}
        blur={!!photo && state.settings.portraitBlur}
      />
      <div className="photo-shade" />
      <div className="photo-top">
        <span className="photo-tag">
          <Images size={14} />
          {photo ? 'Your moments' : 'A moment of calm'}
        </span>
        <IconButton label="Open photo frame" onClick={onExpand}>
          <Maximize2 size={17} />
        </IconButton>
      </div>
      <div className="photo-bottom">
        <div>
          <span className="eyebrow">{photo ? 'LIFE, AT YOUR PACE' : 'MAKE YOURSELF AT HOME'}</span>
          <h3>
            {photo ? 'The good little things.' : 'Your favorite place.\nYour favorite moments.'}
          </h3>
          <p>
            {photo
              ? `${photos.length} ${photos.length === 1 ? 'memory' : 'memories'} · Only on this device`
              : 'Bring your memories into the everyday.'}
          </p>
        </div>
        {photo ? (
          <IconButton label="Next photo" onClick={() => next()}>
            <ChevronRight size={20} />
          </IconButton>
        ) : (
          <button className="button photo-import" onClick={onImport}>
            <PlusIcon />
            Add your photos
          </button>
        )}
      </div>
    </div>
  );
}
function PlusIcon() {
  return <ImagePlus size={17} />;
}
export function PhotosPage({ onFrame }: { onFrame: (id?: string) => void }) {
  const { photos, reloadPhotos, notify, setBusy, busy, photosLoading, setting, state } = useHub();
  const [selection, setSelection] = useState<string[]>([]),
    [selecting, setSelecting] = useState(false),
    [storage, setStorage] = useState(''),
    [progress, setProgress] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void navigator.storage
      ?.estimate()
      .then((e) =>
        setStorage(
          `${((e.usage || 0) / 1024 / 1024).toFixed(1)} MB used${e.quota ? ' of ' + (e.quota / 1024 / 1024 / 1024).toFixed(1) + ' GB available to this origin' : ''}`,
        ),
      )
      .catch(() => {});
  }, [photos.length]);
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    let success = 0;
    const failed: string[] = [];
    try {
      for (const [i, file] of Array.from(files).entries()) {
        setProgress(`Importing ${i + 1} of ${files.length}…`);
        try {
          await importPhoto(file);
          success++;
        } catch (e) {
          failed.push(e instanceof Error ? e.message : file.name);
        }
      }
      await reloadPhotos();
      notify(
        `${success} ${success === 1 ? 'photo' : 'photos'} imported.${failed.length ? ` ${failed.length} could not be imported: ${failed[0]}` : ''}`,
      );
      void navigator.storage?.persist?.().catch(() => {});
    } catch {
      notify('Photo storage is full or unavailable. Try fewer photos.');
    } finally {
      setBusy(false);
      setProgress('');
      if (input.current) input.current.value = '';
    }
  }
  async function remove() {
    if (
      !selection.length ||
      !confirm(
        `Permanently delete ${selection.length} selected ${selection.length === 1 ? 'photo' : 'photos'} from HomeHub?`,
      )
    )
      return;
    try {
      await removePhotos(selection);
      if (selection.includes(state.settings.wallpaper)) setting('wallpaper', '');
      await reloadPhotos();
      setSelection([]);
      notify('Selected photos removed.');
    } catch {
      notify('Could not delete photos. Check storage permissions.');
    }
  }
  return (
    <div className="page-content">
      <SectionHeading eyebrow="The moments that make it home" title="Your photo library">
        <button
          className="button subtle"
          onClick={() => {
            setSelecting(!selecting);
            setSelection([]);
          }}
          disabled={!photos.length}
        >
          {selecting ? 'Done' : 'Select'}
        </button>
        <button className="button subtle" onClick={() => onFrame()} disabled={!photos.length}>
          <Maximize2 size={17} />
          Photo frame
        </button>
        <button className="button primary" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={17} />
          {busy ? progress : 'Import photos'}
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          hidden
          aria-label="Import photos"
          onChange={(e) => void upload(e.target.files)}
        />
      </SectionHeading>
      <div className="library-meta">
        <span>
          {photos.length} {photos.length === 1 ? 'photo' : 'photos'} · Private, on this device
        </span>
        <span>{storage}</span>
        {selection.length > 0 && (
          <button className="button danger" onClick={() => void remove()}>
            <Trash2 size={16} />
            Delete {selection.length}
          </button>
        )}
      </div>
      {photosLoading ? (
        <div className="surface">
          <p>Opening your library…</p>
        </div>
      ) : !photos.length ? (
        <div className="surface photo-empty">
          <div className="empty-photo-art">
            <img src="/landscape.jpg" alt="A tranquil mountain lake" />
            <span>
              <Images size={36} />
            </span>
          </div>
          <Empty
            icon={<ImagePlus size={30} />}
            title="A home for your favorite moments."
            description="Choose photos from your iPad. They’re resized for your display and saved privately on this device."
          >
            <button className="button primary" onClick={() => input.current?.click()}>
              <Upload size={17} />
              Choose photos
            </button>
          </Empty>
        </div>
      ) : (
        <div className="photo-gallery">
          {photos.map((photo) => (
            <div
              className={'gallery-item ' + (selection.includes(photo.id) ? 'selected' : '')}
              key={photo.id}
            >
              <button
                className="gallery-photo"
                aria-label={
                  selecting
                    ? (selection.includes(photo.id) ? 'Deselect ' : 'Select ') +
                      (photo.name || 'photo')
                    : 'View ' + (photo.name || 'photo')
                }
                onClick={() => {
                  if (selecting)
                    setSelection((s) =>
                      s.includes(photo.id) ? s.filter((id) => id !== photo.id) : [...s, photo.id],
                    );
                  else onFrame(photo.id);
                }}
              >
                <img src={photo.url} alt={photo.name || 'Imported photo'} loading="lazy" />
                {selecting && (
                  <span className="photo-selection">
                    {selection.includes(photo.id) && <Check size={17} />}
                  </span>
                )}
              </button>
              <div>
                <span>{photo.name || 'Your memory'}</span>
                <button
                  className="text-button"
                  onClick={() => {
                    setting('wallpaper', photo.id);
                    notify('Dashboard wallpaper updated.');
                  }}
                >
                  Use as wallpaper
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="fine-print">
        JPEG, PNG, WebP and other formats your browser can decode. Photos never leave this device.
        Clearing website data or removing the PWA may delete your library; keep your originals in
        Photos.
      </p>
    </div>
  );
}
export function Frame({ onExit, initialId }: { onExit: () => void; initialId?: string }) {
  const { photos, state } = useHub();
  const { photo, next, paused, setPaused } = useSlideshow(initialId);
  return (
    <div
      className="frame"
      onClick={onExit}
      role="button"
      tabIndex={0}
      aria-label="Return to dashboard"
      onKeyDown={(e) => {
        if ((e.key === 'Enter' && e.target === e.currentTarget) || e.key === 'Escape') onExit();
      }}
    >
      {photo ? (
        <PhotoImage
          url={photo.url}
          alt={photo.name || 'Your photo'}
          fit={state.settings.photoFit}
          blur={state.settings.portraitBlur}
        />
      ) : (
        <PhotoImage url="/landscape.jpg" alt="A quiet mountain lake" />
      )}
      <div className="frame-gradient" />
      {state.settings.overlays && <FrameOverlay />}
      <div className="frame-controls" onClick={(e) => e.stopPropagation()}>
        <IconButton label="Previous photo" disabled={photos.length < 2} onClick={() => next(-1)}>
          <ChevronLeft size={22} />
        </IconButton>
        <IconButton
          label={paused ? 'Resume slideshow' : 'Pause slideshow'}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={19} /> : <Pause size={19} />}
        </IconButton>
        <IconButton label="Next photo" disabled={photos.length < 2} onClick={() => next()}>
          <ChevronRight size={22} />
        </IconButton>
        <span>
          {photos.length
            ? `${photos.findIndex((p) => p.id === photo?.id) + 1} / ${photos.length}`
            : 'Import your photos from the library'}
        </span>
        <IconButton label="Exit photo frame" onClick={onExit}>
          <X size={20} />
        </IconButton>
      </div>
    </div>
  );
}
function FrameOverlay() {
  const { now, state } = useHub();
  return (
    <div className="frame-overlay">
      <div>
        {now.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: state.settings.timeFormat === '12',
        })}
      </div>
      <p>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
    </div>
  );
}
