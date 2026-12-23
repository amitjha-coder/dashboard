'use client';

import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { ExternalLink, Loader2, Plus, Save, Trash2, Video } from 'lucide-react';
import { BACKEND_URL, adminAuthHeaders } from '../../../../lib/adminSession';

const ADMIN_URL = `${BACKEND_URL}/api/collection-stories/admin`;
const STORE_URL = 'https://www.lucirajewelry.com';

const inputClass = 'w-full rounded-[8px] border border-hairline bg-panel px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-ink-muted';
const labelClass = 'mb-1.5 block text-xs font-semibold text-ink-soft';

const emptyStory = () => ({ key: crypto.randomUUID(), collectionHandle: '', active: true, video: '', eyebrow: '', heading: '', body: '' });
const withKeys = (stories) => stories.map((s) => ({ ...s, key: crypto.randomUUID() }));

async function call(options = {}) {
  let res;
  try {
    res = await fetch(ADMIN_URL, { ...options, headers: adminAuthHeaders(options.body ? { 'Content-Type': 'application/json' } : {}) });
  } catch {
    throw new Error('Could not reach the backend. Check that it is running and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data.stories;
  if (res.status === 401) throw new Error('Your dashboard sign-in has expired. Sign out, then sign in again.');
  if (res.status === 404) throw new Error('The backend does not have collection stories yet. Deploy or restart the backend first.');
  throw new Error(data.error || data.message || 'Something went wrong. Please try again.');
}

function StoryCard({ story, number, onChange, onRemove }) {
  const field = (name) => ({
    id: `${story.key}-${name}`,
    className: inputClass,
    value: story[name],
    onChange: (e) => onChange({ [name]: e.target.value }),
  });
  const label = (name, text) => <label htmlFor={`${story.key}-${name}`} className={labelClass}>{text}</label>;

  return (
    <section className='rounded-[8px] border border-hairline-soft bg-panel'>
      <div className='flex items-center justify-between gap-4 border-b border-hairline-soft px-6 py-4'>
        <h2 className='min-w-0 truncate text-sm font-bold text-ink'>{story.heading || `Story ${number}`}</h2>
        <div className='flex shrink-0 items-center gap-4'>
          <label className='flex items-center gap-2 text-sm font-semibold text-ink'>
            <input type='checkbox' className='h-4 w-4 accent-zinc-900' checked={story.active} onChange={(e) => onChange({ active: e.target.checked })} />
            Show on website
          </label>
          <button type='button' onClick={onRemove} aria-label={`Remove story ${number}`} className='rounded-[8px] p-2 text-rose-500 hover:bg-rose-50'>
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className='grid gap-6 p-6 lg:grid-cols-2'>
        <div className='space-y-4'>
          <div className='flex aspect-video items-center justify-center overflow-hidden rounded-[8px] border border-hairline-soft bg-panel-alt text-ink-muted'>
            {story.video ? (
              <video key={story.video} src={story.video} className='h-full w-full object-cover' controls muted playsInline preload='metadata' />
            ) : (
              <Video size={28} strokeWidth={1.25} />
            )}
          </div>
          <div>
            {label('video', 'Shopify video link')}
            <input {...field('video')} placeholder='https://cdn.shopify.com/videos/….mp4' />
            <p className='mt-1.5 text-xs text-ink-muted'>Upload the video in Shopify → Content → Files, then paste its link. It plays without sound, on repeat.</p>
          </div>
        </div>

        <div className='space-y-4'>
          <div>
            {label('collectionHandle', 'Collection')}
            <input {...field('collectionHandle')} placeholder='hexa-moving-diamond, or paste the collection link' />
            {/^[^\s/]+$/.test(story.collectionHandle) && (
              <a href={`${STORE_URL}/collections/${story.collectionHandle}`} target='_blank' rel='noreferrer' className='mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-ink-soft hover:text-ink'>
                Open collection <ExternalLink size={12} />
              </a>
            )}
          </div>
          <div>
            {label('eyebrow', 'Small title (optional)')}
            <input {...field('eyebrow')} maxLength={60} placeholder='Hexa Moving Diamonds' />
          </div>
          <div>
            {label('heading', 'Heading')}
            <input {...field('heading')} maxLength={120} placeholder='An Affair with Movement' />
          </div>
          <div>
            {label('body', 'Text')}
            <textarea {...field('body')} rows={8} maxLength={1500} />
            <p className='mt-1.5 text-xs text-ink-muted'>Press Enter to start a new paragraph.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function CollectionStoriesPage() {
  const [stories, setStories] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    call().then((list) => setStories(withKeys(list))).catch((err) => setError(err.message));
  }, []);

  const change = (key, values) => setStories((list) => list.map((s) => (s.key === key ? { ...s, ...values } : s)));
  const remove = (story) => {
    if (confirm(`Remove "${story.heading || 'this story'}"? It leaves the website after you save.`)) {
      setStories((list) => list.filter((s) => s.key !== story.key));
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      setStories(withKeys(await call({ method: 'PUT', body: JSON.stringify({ stories }) })));
      toast.success('Saved. The website follows within a minute.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className='mx-auto max-w-7xl px-8 py-10'>
      <div className='mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-center'>
        <div className='min-w-0'>
          <h1 className='admin-title'>Collection Story</h1>
          <p className='admin-subtitle'>A video and text section on every product page of a collection. It replaces &ldquo;Story Behind The Product&rdquo;. If a product is in two collections with a story, the higher one here is shown.</p>
        </div>
        {stories && (
          <div className='flex shrink-0 gap-3'>
            <button type='button' onClick={() => setStories([...stories, emptyStory()])} className='inline-flex items-center gap-2 rounded-[8px] border border-hairline bg-panel px-4 py-2.5 text-sm font-semibold text-ink hover:bg-row-hover'>
              <Plus size={16} /> Add story
            </button>
            <button type='button' onClick={save} disabled={saving} className='inline-flex items-center gap-2 rounded-[8px] bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-50'>
              {saving ? <Loader2 size={16} className='animate-spin' /> : <Save size={16} />} Save changes
            </button>
          </div>
        )}
      </div>

      {error && <p role='alert' className='rounded-[8px] border border-hairline-soft bg-panel p-6 text-sm text-ink'>{error}</p>}
      {!error && !stories && <div className='flex justify-center py-40'><Loader2 className='animate-spin text-ink-muted' size={32} /></div>}
      {stories?.length === 0 && <p className='rounded-[8px] border border-hairline-soft bg-panel p-6 text-sm text-ink-soft'>No stories yet. Add one to show a video on a collection&apos;s product pages.</p>}

      <div className='space-y-6'>
        {stories?.map((story, i) => (
          <StoryCard key={story.key} story={story} number={i + 1} onChange={(values) => change(story.key, values)} onRemove={() => remove(story)} />
        ))}
      </div>
    </div>
  );
}
