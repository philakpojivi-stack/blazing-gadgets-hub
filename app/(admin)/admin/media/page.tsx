'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, ImageIcon, Trash2, Upload } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { MediaItem } from '@/types';

function storagePathFromUrl(url: string, bucket: string): string | null {
  const marker = `/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const path = url.slice(idx + marker.length).split('?')[0];
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

export default function AdminMediaPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const loadItems = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from('media')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) showToast('Could not load media library.', 'error');
    setItems((data ?? []) as MediaItem[]);
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (!isSupabaseConfigured()) {
      showToast('Supabase is not configured.', 'error');
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      let successCount = 0;
      for (const file of Array.from(files).slice(0, 10)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName}`;
        const { error: uploadError } = await supabase.storage.from('media-library').upload(path, file);
        if (uploadError) {
          showToast(`Upload failed for ${file.name}: ${uploadError.message}`, 'error');
          continue;
        }
        const { data: publicUrl } = supabase.storage.from('media-library').getPublicUrl(path);
        const { data: row, error: insertError } = await supabase
          .from('media')
          .insert({
            url: publicUrl.publicUrl,
            filename: file.name,
            size: file.size,
            mime_type: file.type || null,
          })
          .select()
          .single();
        if (insertError) {
          showToast(`Saved file but could not register ${file.name}: ${insertError.message}`, 'error');
          continue;
        }
        if (row) {
          setItems((prev) => [row as MediaItem, ...prev]);
          successCount += 1;
        }
      }
      if (successCount > 0) showToast(`${successCount} file(s) uploaded`, 'success');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (item: MediaItem) => {
    if (!window.confirm(`Delete "${item.filename}" from the media library?`)) return;
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from('media').delete().eq('id', item.id);
      if (error) throw error;
      const path = storagePathFromUrl(item.url, 'media-library');
      if (path) {
        await supabase.storage.from('media-library').remove([path]);
      }
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      showToast('Media deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete media item.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
          Media Library
        </h1>
        <p className="text-[14px] text-text-secondary mt-1">
          Upload and manage images stored in Supabase Storage. Copy a URL to use it in product,
          category, banner or brand fields.
        </p>
      </div>

      <label
        className={`bg-white border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center transition-colors ${
          uploading
            ? 'border-royal_purple/50 cursor-wait'
            : 'border-border-subtle cursor-pointer hover:border-royal_purple/50'
        }`}
      >
        <Upload className="w-7 h-7 text-royal_purple mb-2" />
        <span className="text-[14px] font-semibold text-text-primary">
          {uploading ? 'Uploading…' : 'Click to upload images'}
        </span>
        <span className="text-[12px] text-text-secondary mt-1">
          PNG, JPG or WebP — up to 10 files at a time
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleUpload}
          className="hidden"
          disabled={uploading}
        />
      </label>

      {loading ? (
        <div className="h-40 rounded-2xl bg-white border border-border-subtle skeleton-shimmer" />
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-soft_lavender_grey flex items-center justify-center mx-auto mb-3">
            <ImageIcon className="w-6 h-6 text-royal_purple" />
          </div>
          <p className="text-[15px] font-semibold text-text-primary mb-1">No media uploaded yet</p>
          <p className="text-[13px] text-text-secondary">
            Upload product photography, banners and brand assets here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-border-subtle overflow-hidden shadow-card group"
            >
              <div className="aspect-square bg-soft_lavender_grey relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.url} alt={item.filename} className="w-full h-full object-cover" />
              </div>
              <div className="p-2.5 flex items-center justify-between gap-2">
                <span className="text-[12px] truncate text-text-secondary" title={item.filename}>
                  {item.filename}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(item.url);
                      showToast('URL copied', 'info');
                    }}
                    className="p-1.5 text-text-secondary hover:text-royal_purple cursor-pointer"
                    title="Copy URL"
                    aria-label={`Copy URL for ${item.filename}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-1.5 text-text-secondary hover:text-destructive cursor-pointer"
                    title="Delete"
                    aria-label={`Delete ${item.filename}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
