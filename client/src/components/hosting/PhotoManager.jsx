import { EmptyState } from '../ui/EmptyState.jsx';
import { Card } from '../ui/Card.jsx';
import { Input } from '../ui/Input.jsx';
import { Inline, Section } from '../layout/Layout.jsx';
import { useState } from 'react';
import { useHostingAction } from '../../hooks/useHosting.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { Button } from '../ui/Button.jsx';
import { ListingPhoto } from '../listings/ListingPhoto.jsx';
export function PhotoManager({ listing }) {
  const { features } = useConfig();
  const upload = useHostingAction('uploadPhoto'),
    order = useHostingAction('orderPhotos'),
    remove = useHostingAction('deletePhoto');
  const [error, setError] = useState(''),
    [drag, setDrag] = useState(null),
    [uploading, setUploading] = useState(false);
  const busy = uploading || order.isPending || remove.isPending;
  const photos = listing.photos ?? [];
  const run = async (action) => {
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e.message);
    }
  };
  const reorder = (from, to) =>
    run(async () => {
      const changed = photos.map((p) => ({
        id: p._id,
        caption: p.caption || '',
      }));
      changed.splice(to, 0, changed.splice(from, 1)[0]);
      await order.mutateAsync({
        id: listing._id,
        photos: changed,
      });
    });
  return (
    <Section as="section">
      <h3>Show guests around</h3>
      <p>
        JPEG, PNG or WebP · up to 8 MB each · 5–30 photos. Drag to reorder; the first photo is your
        cover. Move buttons work with a keyboard.
      </p>
      {features.uploads ? (
        <label className="upload-zone">
          {uploading ? 'Uploading and preparing photos…' : 'Add photos'}
          <input
            type="file"
            aria-label="Add photos"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={busy || photos.length >= 30}
            onChange={async (event) => {
              const files = [...event.target.files];
              event.target.value = '';
              setUploading(true);
              await run(async () => {
                if (files.length + photos.length > 30)
                  throw new Error('Choose at most 30 photos in total.');
                for (const file of files)
                  await upload.mutateAsync({
                    id: listing._id,
                    file,
                  });
              });
              setUploading(false);
            }}
          />
        </label>
      ) : (
        <p role="status">
          Photo uploads need Cloudinary on this deployment. Your existing photos and draft remain
          available.
        </p>
      )}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      {photos.length === 0 && (
        <EmptyState title="No photos yet" message="Add your first view of the space." />
      )}
      <div className="photo-manager">
        {photos.map((photo, index) => (
          <Card
            as="article"
            key={photo._id}
            draggable={!busy}
            onDragStart={() => setDrag(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (drag !== null && drag !== index) reorder(drag, index);
              setDrag(null);
            }}
          >
            <ListingPhoto
              src={photo.url}
              widths={photo.widths}
              alt={photo.caption || `Listing photo ${index + 1}`}
            />
            <strong>{index === 0 ? 'Cover photo' : `Photo ${index + 1}`}</strong>
            <Input
              label={`Caption ${index + 1}`}
              id={`caption-${photo._id}`}
              maxLength={200}
              defaultValue={photo.caption}
              disabled={busy}
              onBlur={(event) => {
                if (event.target.value !== (photo.caption || ''))
                  run(() =>
                    order.mutateAsync({
                      id: listing._id,
                      photos: photos.map((p) => ({
                        id: p._id,
                        caption: p._id === photo._id ? event.target.value : p.caption || '',
                      })),
                    }),
                  );
              }}
            />
            <Inline className="form-actions">
              <Button
                variant="secondary"
                disabled={busy || index === 0}
                onClick={() => reorder(index, 0)}
              >
                Make cover
              </Button>
              <Button
                variant="secondary"
                aria-label={`Move photo ${index + 1} left`}
                disabled={busy || index === 0}
                onClick={() => reorder(index, index - 1)}
              >
                ←
              </Button>
              <Button
                variant="secondary"
                aria-label={`Move photo ${index + 1} right`}
                disabled={busy || index === photos.length - 1}
                onClick={() => reorder(index, index + 1)}
              >
                →
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(() =>
                    remove.mutateAsync({
                      id: listing._id,
                      photoId: photo._id,
                    }),
                  )
                }
              >
                Delete photo {index + 1}
              </Button>
            </Inline>
          </Card>
        ))}
      </div>
    </Section>
  );
}
