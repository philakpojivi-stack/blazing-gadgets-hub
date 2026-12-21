'use client';

import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

interface ImageUrlInputProps {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  bucket?: 'media-library' | 'brand-assets' | 'product-images';
  previewClassName?: string;
}

export function ImageUrlInput({
  label,
  value,
  onChange,
  bucket = 'media-library',
  previewClassName = 'w-16 h-16',
}: ImageUrlInputProps) {
  const { showToast } = useToast();
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isSupabaseConfigured()) {
      onChange(URL.createObjectURL(file));
      showToast('Image preview updated', 'info');
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-');
      const path = `storefront/${Date.now()}-${safeName}`;
      const { error } = await supabase.storage.from(bucket).upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      });
      if (error) throw error;

      const {
        data: { publicUrl },
      } = supabase.storage.from(bucket).getPublicUrl(path);

      if (bucket === 'media-library') {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        await supabase.from('media').insert({
          url: publicUrl,
          filename: file.name,
          size: file.size,
          mime_type: file.type,
          uploaded_by: user?.id ?? null,
        });
      }

      onChange(publicUrl);
      showToast('Image uploaded', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Image upload failed',
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-3">
        <div
          className={`relative shrink-0 rounded-lg overflow-hidden border border-border-subtle bg-background-secondary ${previewClassName}`}
        >
          {value ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt={label} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(null)}
                title="Remove image"
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[10px] text-text-secondary text-center px-1">
              No image
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <Input
            label={label}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value || null)}
          />
        </div>

        <label
          className={`h-13 px-3.5 rounded-lg border border-border-subtle bg-white text-text-primary text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-royal_purple shrink-0 ${
            uploading ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'Uploading' : 'Upload'}</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
            disabled={uploading}
          />
        </label>
      </div>
    </div>
  );
}
