'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit2, FolderTree, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLocalFormDraft } from '@/hooks/useLocalFormDraft';
import { ImageUrlInput } from '@/components/admin/ImageUrlInput';
import { flattenCategoryOptions, getCategoryDescendantIds } from '@/lib/categories';
import { slugify } from '@/lib/utils';
import type { Category } from '@/types';

const textareaClass =
  'w-full p-3 rounded-lg border border-border-subtle text-[14px] bg-white text-text-primary focus:outline-none focus:border-royal_purple';

const CATEGORY_DRAFT_KEY = 'bg_draft_v1_admin_category_form';

interface CategoryFormDraft {
  editingId: string | null;
  name: string;
  slug: string;
  description: string;
  parentId: string;
  imageUrl: string;
  sortOrder: string;
}

function isBlankCategoryDraft(draft: CategoryFormDraft): boolean {
  const order = draft.sortOrder.trim();
  return (
    !draft.editingId &&
    !draft.name.trim() &&
    !draft.slug.trim() &&
    !draft.description.trim() &&
    !draft.parentId &&
    !draft.imageUrl.trim() &&
    (!order || order === '0')
  );
}

export default function AdminCategoriesPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('0');

  // Keep every in-progress category create/edit in localStorage so a refresh
  // restores the exact typed values (including which category was being edited).
  const formDraft = useMemo<CategoryFormDraft>(
    () => ({ editingId, name, slug, description, parentId, imageUrl, sortOrder }),
    [editingId, name, slug, description, parentId, imageUrl, sortOrder]
  );
  useLocalFormDraft<CategoryFormDraft>({
    storageKey: CATEGORY_DRAFT_KEY,
    value: formDraft,
    isBlank: isBlankCategoryDraft,
    onRestore: (draft) => {
      setEditingId(typeof draft.editingId === 'string' ? draft.editingId : null);
      setName(typeof draft.name === 'string' ? draft.name : '');
      setSlug(typeof draft.slug === 'string' ? draft.slug : '');
      setDescription(typeof draft.description === 'string' ? draft.description : '');
      setParentId(typeof draft.parentId === 'string' ? draft.parentId : '');
      setImageUrl(typeof draft.imageUrl === 'string' ? draft.imageUrl : '');
      setSortOrder(typeof draft.sortOrder === 'string' ? draft.sortOrder : '0');
    },
  });

  const loadCategories = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      setCategories((data ?? []) as Category[]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load categories',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setDescription('');
    setParentId('');
    setImageUrl('');
    setSortOrder(String(categories.length));
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setParentId(cat.parent_id || '');
    setImageUrl(cat.image_url || '');
    setSortOrder(String(cat.sort_order ?? 0));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Category name is required', 'error');
      return;
    }
    const finalSlug = slug.trim() || slugify(name);
    if (!isSupabaseConfigured()) {
      showToast('Connect Supabase to save categories', 'error');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: name.trim(),
        slug: finalSlug,
        description: description.trim() || null,
        image_url: imageUrl.trim() || null,
        parent_id: parentId || null,
        sort_order: Number(sortOrder) || 0,
      };

      if (editingId) {
        const { data, error } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', editingId)
          .select('*')
          .single();
        if (error) throw error;
        const updated = data as Category;
        setCategories((prev) =>
          prev
            .map((cat) => (cat.id === updated.id ? updated : cat))
            .sort((a, b) => a.sort_order - b.sort_order)
        );
        showToast('Category updated', 'success');
      } else {
        const { data, error } = await supabase
          .from('categories')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        const created = data as Category;
        setCategories((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order)
        );
        showToast('Category created', 'success');
      }
      resetForm();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save category',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from('categories').delete().eq('id', cat.id);
      if (error) throw error;
      setCategories((prev) => prev.filter((item) => item.id !== cat.id));
      if (editingId === cat.id) resetForm();
      showToast('Category deleted', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete category',
        'error'
      );
    }
  };

  const parentName = (id: string | null) =>
    id ? categories.find((cat) => cat.id === id)?.name || 'Unknown' : null;

  const categoryOptions = useMemo(() => flattenCategoryOptions(categories), [categories]);
  const blockedParentIds = useMemo(
    () => new Set(editingId ? getCategoryDescendantIds(categories, editingId) : []),
    [categories, editingId]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] text-text-primary">Categories</h1>
        <p className="text-[14px] text-text-secondary">
          Create and edit departments and nested collections. Category images and names appear on the storefront homepage.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[20px] flex items-center gap-2">
              {editingId ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingId ? 'Edit Category' : 'New Category'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[13px] text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <Input
            label="Category Name"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editingId) setSlug(slugify(e.target.value));
            }}
          />
          <Input
            label="Slug"
            value={slug}
            onChange={(e) => setSlug(slugify(e.target.value))}
          />
          <div>
            <label className="block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={textareaClass}
            />
          </div>

          <ImageUrlInput
            label="Category Image"
            value={imageUrl || null}
            onChange={(value) => setImageUrl(value || '')}
            previewClassName="w-16 h-16"
          />

          <div>
            <label className="block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-1.5">
              Parent Category
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-border-subtle text-[14px] bg-white"
            >
              <option value="">No Parent (Top Level)</option>
              {categoryOptions.map(({ category: cat, depth }) => (
                <option key={cat.id} value={cat.id} disabled={blockedParentIds.has(cat.id)}>
                  {'\u00A0\u00A0'.repeat(depth)}
                  {depth > 0 ? `— ${cat.name}` : cat.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Sort Order"
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />

          <Button type="submit" variant="primary" className="w-full" isLoading={saving}>
            {editingId ? 'Save Changes' : 'Create Category'}
          </Button>
        </form>

        <div className="lg:col-span-8 bg-white rounded-xl border border-border-subtle shadow-card divide-y divide-border-subtle">
          {loading ? (
            <div className="p-8 text-center text-[14px] text-text-secondary">
              Loading categoriesâ€¦
            </div>
          ) : categories.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-text-secondary">
              No categories yet. Create one to feature it on the storefront.
            </div>
          ) : (
            categoryOptions.map(({ category: cat, depth }) => (
              <div
                key={cat.id}
                className="p-5 pr-5 flex items-center justify-between gap-4"
                style={{ paddingLeft: `${1.25 + depth * 1.35}rem` }}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-14 rounded-lg overflow-hidden bg-background-secondary border border-border-subtle shrink-0 flex items-center justify-center">
                    {cat.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cat.image_url}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FolderTree className="w-5 h-5 text-royal_purple" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-text-primary truncate">{cat.name}</p>
                    <p className="text-[12px] text-text-secondary truncate">
                      /{cat.slug}
                      {parentName(cat.parent_id) ? ` Â· Parent: ${parentName(cat.parent_id)}` : ''}
                      {` Â· Order ${cat.sort_order}`}
                    </p>
                    {cat.description && (
                      <p className="text-[12px] text-text-secondary truncate">{cat.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    className="p-2 text-text-secondary hover:text-royal_purple rounded-lg cursor-pointer"
                    title="Edit category"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(cat)}
                    className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                    title="Delete category"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
