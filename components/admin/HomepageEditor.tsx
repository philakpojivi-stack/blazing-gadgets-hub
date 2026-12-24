'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { useToast } from '@/context/ToastContext';
import { useAutoSave } from '@/hooks/useAutoSave';
import { clearDraft, readDraft, writeDraft } from '@/lib/admin-drafts';
import { saveStorefrontContent } from '@/lib/storefront-admin';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { ImageUrlInput } from '@/components/admin/ImageUrlInput';
import { HomepageCopyEditor } from '@/components/admin/HomepageCopyEditor';
import {
  DEFAULT_HOMEPAGE_CONTENT,
  mergePageContent,
  type HomepageContent,
} from '@/lib/storefront-content';
import type { HeroSlide, PromoBanner, SocialPost, Testimonial } from '@/types';

const HOME_COPY_DRAFT_KEY = 'bg_draft_v1_storefront_home';
const SLIDE_FORM_DRAFT_KEY = 'bg_draft_v1_home_slide_form';
const BANNER_FORM_DRAFT_KEY = 'bg_draft_v1_home_banner_form';
const TESTIMONIAL_FORM_DRAFT_KEY = 'bg_draft_v1_home_testimonial_form';
const SOCIAL_FORM_DRAFT_KEY = 'bg_draft_v1_home_social_form';

const textareaClass =
  'w-full p-3 rounded-lg border border-border-subtle text-[14px] bg-white text-text-primary focus:outline-none focus:border-royal_purple';
const labelClass =
  'block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-1.5';

interface SlideForm {
  image_url: string;
  image_alt: string;
  eyebrow: string;
  heading: string;
  subheading: string;
  cta_text: string;
  cta_link: string;
  secondary_cta_text: string;
  secondary_cta_link: string;
  sort_order: string;
  is_active: boolean;
}

interface TestimonialForm {
  author_name: string;
  author_role: string;
  quote: string;
  rating: string;
  is_active: boolean;
}

interface SocialForm {
  image_url: string;
  caption: string;
  link_url: string;
  sort_order: string;
  is_active: boolean;
}

interface BannerForm {
  image_url: string;
  title: string;
  subtitle: string;
  cta_text: string;
  cta_link: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

function emptySlideForm(sortOrder = 0): SlideForm {
  return {
    image_url: '',
    image_alt: '',
    eyebrow: '',
    heading: '',
    subheading: '',
    cta_text: 'Shop Now',
    cta_link: '/products',
    secondary_cta_text: 'Explore Categories',
    secondary_cta_link: '/categories',
    sort_order: String(sortOrder),
    is_active: true,
  };
}

function emptyTestimonialForm(): TestimonialForm {
  return {
    author_name: '',
    author_role: '',
    quote: '',
    rating: '5',
    is_active: true,
  };
}

function emptySocialForm(sortOrder = 0): SocialForm {
  return {
    image_url: '',
    caption: '',
    link_url: '',
    sort_order: String(sortOrder),
    is_active: true,
  };
}

function emptyBannerForm(): BannerForm {
  return {
    image_url: '',
    title: '',
    subtitle: '',
    cta_text: 'Shop the Edit',
    cta_link: '/products',
    start_date: '',
    end_date: '',
    is_active: true,
  };
}

function isoToLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function bannerToForm(banner: PromoBanner): BannerForm {
  return {
    image_url: banner.image_url || '',
    title: banner.title || '',
    subtitle: banner.subtitle || '',
    cta_text: banner.cta_text || '',
    cta_link: banner.cta_link || '',
    start_date: isoToLocalInput(banner.start_date),
    end_date: isoToLocalInput(banner.end_date),
    is_active: banner.is_active,
  };
}

export function HomepageEditor() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);

  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [slideForm, setSlideForm] = useState<SlideForm>(emptySlideForm());
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [savingSlide, setSavingSlide] = useState(false);

  const [banner, setBanner] = useState<PromoBanner | null>(null);
  const [bannerForm, setBannerForm] = useState<BannerForm>(emptyBannerForm());
  const [savingBanner, setSavingBanner] = useState(false);

  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [testimonialForm, setTestimonialForm] = useState<TestimonialForm>(
    emptyTestimonialForm()
  );
  const [editingTestimonialId, setEditingTestimonialId] = useState<string | null>(
    null
  );
  const [savingTestimonial, setSavingTestimonial] = useState(false);

  const [socialPosts, setSocialPosts] = useState<SocialPost[]>([]);
  const [socialForm, setSocialForm] = useState<SocialForm>(emptySocialForm());
  const [editingSocialId, setEditingSocialId] = useState<string | null>(null);
  const [savingSocial, setSavingSocial] = useState(false);

  const [homeCopy, setHomeCopy] = useState<HomepageContent>(DEFAULT_HOMEPAGE_CONTENT);
  const [savingCopy, setSavingCopy] = useState(false);

  // Baselines let us tell whether a form was actually edited, so opening the
  // editor never writes a pointless draft and saved values clear their draft.
  const slideBaselineRef = useRef(JSON.stringify(emptySlideForm()));
  const bannerBaselineRef = useRef(JSON.stringify(emptyBannerForm()));
  const testimonialBaselineRef = useRef(JSON.stringify(emptyTestimonialForm()));
  const socialBaselineRef = useRef(JSON.stringify(emptySocialForm()));

  const loadAll = useCallback(async () => {
    const draftCopy = readDraft<HomepageContent>(HOME_COPY_DRAFT_KEY);
    const draftSlide = readDraft<{ editingId: string | null; form: SlideForm }>(
      SLIDE_FORM_DRAFT_KEY
    );
    const draftBanner = readDraft<{ form: BannerForm }>(BANNER_FORM_DRAFT_KEY);
    const draftTestimonial = readDraft<{ editingId: string | null; form: TestimonialForm }>(
      TESTIMONIAL_FORM_DRAFT_KEY
    );
    const draftSocial = readDraft<{ editingId: string | null; form: SocialForm }>(
      SOCIAL_FORM_DRAFT_KEY
    );

    if (!isSupabaseConfigured()) {
      setHomeCopy(draftCopy ?? DEFAULT_HOMEPAGE_CONTENT);
      if (draftSlide?.form) {
        setEditingSlideId(draftSlide.editingId);
        const form = { ...emptySlideForm(), ...draftSlide.form };
        slideBaselineRef.current = JSON.stringify(form);
        setSlideForm(form);
      }
      if (draftBanner?.form) {
        const form = { ...emptyBannerForm(), ...draftBanner.form };
        bannerBaselineRef.current = JSON.stringify(form);
        setBannerForm(form);
      }
      if (draftTestimonial?.form) {
        setEditingTestimonialId(draftTestimonial.editingId);
        const form = { ...emptyTestimonialForm(), ...draftTestimonial.form };
        testimonialBaselineRef.current = JSON.stringify(form);
        setTestimonialForm(form);
      }
      if (draftSocial?.form) {
        setEditingSocialId(draftSocial.editingId);
        const form = { ...emptySocialForm(), ...draftSocial.form };
        socialBaselineRef.current = JSON.stringify(form);
        setSocialForm(form);
      }
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const [slidesRes, bannerRes, testimonialsRes, socialRes, contentRes] =
        await Promise.all([
          supabase.from('hero_slides').select('*').order('sort_order', { ascending: true }),
          supabase.from('promo_banners').select('*').limit(1).maybeSingle(),
          supabase.from('testimonials').select('*'),
          supabase
            .from('social_posts')
            .select('*')
            .order('sort_order', { ascending: true }),
          supabase.from('page_content').select('content').eq('slug', 'home').maybeSingle(),
        ]);

      const loadedSlides = (slidesRes.data ?? []) as HeroSlide[];
      const loadedBanner = (bannerRes.data as PromoBanner | null) ?? null;
      const loadedTestimonials = (testimonialsRes.data ?? []) as Testimonial[];
      const loadedSocial = (socialRes.data ?? []) as SocialPost[];

      setSlides(loadedSlides);
      setBanner(loadedBanner);
      const nextBannerForm = draftBanner?.form
        ? { ...emptyBannerForm(), ...draftBanner.form }
        : loadedBanner
          ? bannerToForm(loadedBanner)
          : emptyBannerForm();
      bannerBaselineRef.current = JSON.stringify(nextBannerForm);
      setBannerForm(nextBannerForm);

      setTestimonials(loadedTestimonials);
      if (draftTestimonial?.form) {
        const validEditingId =
          draftTestimonial.editingId &&
          loadedTestimonials.some((item) => item.id === draftTestimonial.editingId)
            ? draftTestimonial.editingId
            : null;
        const form = { ...emptyTestimonialForm(), ...draftTestimonial.form };
        setEditingTestimonialId(validEditingId);
        testimonialBaselineRef.current = JSON.stringify(form);
        setTestimonialForm(form);
      }

      setSocialPosts(loadedSocial);
      if (draftSocial?.form) {
        const validEditingId =
          draftSocial.editingId && loadedSocial.some((item) => item.id === draftSocial.editingId)
            ? draftSocial.editingId
            : null;
        const form = { ...emptySocialForm(), ...draftSocial.form };
        setEditingSocialId(validEditingId);
        socialBaselineRef.current = JSON.stringify(form);
        setSocialForm(form);
      }

      if (draftSlide?.form) {
        const validEditingId =
          draftSlide.editingId && loadedSlides.some((item) => item.id === draftSlide.editingId)
            ? draftSlide.editingId
            : null;
        const form = { ...emptySlideForm(loadedSlides.length), ...draftSlide.form };
        setEditingSlideId(validEditingId);
        slideBaselineRef.current = JSON.stringify(form);
        setSlideForm(form);
      } else {
        const freshSlideForm = emptySlideForm(loadedSlides.length);
        slideBaselineRef.current = JSON.stringify(freshSlideForm);
        setSlideForm(freshSlideForm);
      }

      setHomeCopy(
        draftCopy ??
          mergePageContent<HomepageContent>(
            DEFAULT_HOMEPAGE_CONTENT,
            contentRes.data?.content ?? null
          )
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load homepage content',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Backend autosave for Homepage Copy & Sections.
  const copyAuto = useAutoSave<HomepageContent>({
    storageKey: HOME_COPY_DRAFT_KEY,
    value: homeCopy,
    enabled: !loading,
    save: (value) => saveStorefrontContent('home', 'Homepage', value),
  });

  // Local drafts for the add/edit forms (hero slides, banner, testimonials,
  // social posts) so partially typed entries survive a refresh or tab switch.
  useEffect(() => {
    if (loading) return;
    const serialized = JSON.stringify(slideForm);
    if (serialized === slideBaselineRef.current) {
      clearDraft(SLIDE_FORM_DRAFT_KEY);
    } else {
      writeDraft(SLIDE_FORM_DRAFT_KEY, { editingId: editingSlideId, form: slideForm });
    }
  }, [loading, editingSlideId, slideForm]);

  useEffect(() => {
    if (loading) return;
    const serialized = JSON.stringify(bannerForm);
    if (serialized === bannerBaselineRef.current) {
      clearDraft(BANNER_FORM_DRAFT_KEY);
    } else {
      writeDraft(BANNER_FORM_DRAFT_KEY, { form: bannerForm });
    }
  }, [loading, bannerForm]);

  useEffect(() => {
    if (loading) return;
    const serialized = JSON.stringify(testimonialForm);
    if (serialized === testimonialBaselineRef.current) {
      clearDraft(TESTIMONIAL_FORM_DRAFT_KEY);
    } else {
      writeDraft(TESTIMONIAL_FORM_DRAFT_KEY, {
        editingId: editingTestimonialId,
        form: testimonialForm,
      });
    }
  }, [loading, editingTestimonialId, testimonialForm]);

  useEffect(() => {
    if (loading) return;
    const serialized = JSON.stringify(socialForm);
    if (serialized === socialBaselineRef.current) {
      clearDraft(SOCIAL_FORM_DRAFT_KEY);
    } else {
      writeDraft(SOCIAL_FORM_DRAFT_KEY, { editingId: editingSocialId, form: socialForm });
    }
  }, [loading, editingSocialId, socialForm]);

  // --------------------------------------------------------------------------
  // Hero slides
  // --------------------------------------------------------------------------
  const saveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideForm.image_url.trim() || !slideForm.heading.trim()) {
      showToast('Hero image and heading are required', 'error');
      return;
    }
    if (!isSupabaseConfigured()) {
      showToast('Connect Supabase to save homepage content', 'error');
      return;
    }
    setSavingSlide(true);
    try {
      const supabase = createClient();
      const payload = {
        image_url: slideForm.image_url.trim(),
        image_alt: slideForm.image_alt.trim() || null,
        eyebrow: slideForm.eyebrow.trim() || null,
        heading: slideForm.heading.trim(),
        subheading: slideForm.subheading.trim() || null,
        cta_text: slideForm.cta_text.trim() || 'Shop Now',
        cta_link: slideForm.cta_link.trim() || '/products',
        secondary_cta_text: slideForm.secondary_cta_text.trim() || null,
        secondary_cta_link: slideForm.secondary_cta_link.trim() || null,
        sort_order: Number(slideForm.sort_order) || 0,
        is_active: slideForm.is_active,
      };

      if (editingSlideId) {
        const { data, error } = await supabase
          .from('hero_slides')
          .update(payload)
          .eq('id', editingSlideId)
          .select('*')
          .single();
        if (error) throw error;
        const updated = data as HeroSlide;
        setSlides((prev) =>
          prev
            .map((slide) => (slide.id === updated.id ? updated : slide))
            .sort((a, b) => a.sort_order - b.sort_order)
        );
        showToast('Hero slide updated', 'success');
      } else {
        const { data, error } = await supabase
          .from('hero_slides')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        const created = data as HeroSlide;
        setSlides((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order)
        );
        showToast('Hero slide added', 'success');
      }
      const freshForm = emptySlideForm(slides.length + 1);
      slideBaselineRef.current = JSON.stringify(freshForm);
      setEditingSlideId(null);
      setSlideForm(freshForm);
      clearDraft(SLIDE_FORM_DRAFT_KEY);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save slide', 'error');
    } finally {
      setSavingSlide(false);
    }
  };

  const editSlide = (slide: HeroSlide) => {
    const nextForm: SlideForm = {
      image_url: slide.image_url,
      image_alt: slide.image_alt || '',
      eyebrow: slide.eyebrow || '',
      heading: slide.heading,
      subheading: slide.subheading || '',
      cta_text: slide.cta_text,
      cta_link: slide.cta_link,
      secondary_cta_text: slide.secondary_cta_text || '',
      secondary_cta_link: slide.secondary_cta_link || '',
      sort_order: String(slide.sort_order),
      is_active: slide.is_active,
    };
    setEditingSlideId(slide.id);
    slideBaselineRef.current = JSON.stringify(nextForm);
    setSlideForm(nextForm);
    clearDraft(SLIDE_FORM_DRAFT_KEY);
  };

  const cancelSlideEdit = () => {
    const freshForm = emptySlideForm(slides.length);
    setEditingSlideId(null);
    slideBaselineRef.current = JSON.stringify(freshForm);
    setSlideForm(freshForm);
    clearDraft(SLIDE_FORM_DRAFT_KEY);
  };

  const deleteSlide = async (slide: HeroSlide) => {
    if (!window.confirm(`Delete hero slide "${slide.heading}"?`)) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from('hero_slides').delete().eq('id', slide.id);
      if (error) throw error;
      setSlides((prev) => prev.filter((item) => item.id !== slide.id));
      if (editingSlideId === slide.id) {
        const freshForm = emptySlideForm(slides.length);
        slideBaselineRef.current = JSON.stringify(freshForm);
        setEditingSlideId(null);
        setSlideForm(freshForm);
        clearDraft(SLIDE_FORM_DRAFT_KEY);
      }
      showToast('Hero slide deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete slide', 'error');
    }
  };

  // --------------------------------------------------------------------------
  // Promo banner
  // --------------------------------------------------------------------------
  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerForm.title.trim()) {
      showToast('Promo title is required', 'error');
      return;
    }
    if (!isSupabaseConfigured()) {
      showToast('Connect Supabase to save homepage content', 'error');
      return;
    }
    setSavingBanner(true);
    try {
      const supabase = createClient();
      const payload = {
        image_url: bannerForm.image_url.trim() || null,
        title: bannerForm.title.trim(),
        subtitle: bannerForm.subtitle.trim() || null,
        cta_text: bannerForm.cta_text.trim() || null,
        cta_link: bannerForm.cta_link.trim() || null,
        start_date: localInputToIso(bannerForm.start_date),
        end_date: localInputToIso(bannerForm.end_date),
        is_active: bannerForm.is_active,
      };

      if (banner?.id) {
        const { data, error } = await supabase
          .from('promo_banners')
          .update(payload)
          .eq('id', banner.id)
          .select('*')
          .single();
        if (error) throw error;
        const savedBanner = data as PromoBanner;
        const savedForm = bannerToForm(savedBanner);
        setBanner(savedBanner);
        bannerBaselineRef.current = JSON.stringify(savedForm);
        setBannerForm(savedForm);
        clearDraft(BANNER_FORM_DRAFT_KEY);
        showToast('Promo banner updated', 'success');
      } else {
        const { data, error } = await supabase
          .from('promo_banners')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        const savedBanner = data as PromoBanner;
        const savedForm = bannerToForm(savedBanner);
        setBanner(savedBanner);
        bannerBaselineRef.current = JSON.stringify(savedForm);
        setBannerForm(savedForm);
        clearDraft(BANNER_FORM_DRAFT_KEY);
        showToast('Promo banner created', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save promo banner', 'error');
    } finally {
      setSavingBanner(false);
    }
  };

  const removeBanner = async () => {
    if (!banner?.id) return;
    if (!window.confirm('Remove the promo banner from the storefront?')) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from('promo_banners').delete().eq('id', banner.id);
      if (error) throw error;
      const emptyForm = emptyBannerForm();
      bannerBaselineRef.current = JSON.stringify(emptyForm);
      setBanner(null);
      setBannerForm(emptyForm);
      clearDraft(BANNER_FORM_DRAFT_KEY);
      showToast('Promo banner removed', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove banner', 'error');
    }
  };

  // --------------------------------------------------------------------------
  // Testimonials
  // --------------------------------------------------------------------------
  const saveTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testimonialForm.author_name.trim() || !testimonialForm.quote.trim()) {
      showToast('Author name and quote are required', 'error');
      return;
    }
    if (!isSupabaseConfigured()) {
      showToast('Connect Supabase to save testimonials', 'error');
      return;
    }
    setSavingTestimonial(true);
    try {
      const supabase = createClient();
      const payload = {
        author_name: testimonialForm.author_name.trim(),
        author_role: testimonialForm.author_role.trim() || null,
        quote: testimonialForm.quote.trim(),
        rating: Math.min(5, Math.max(1, Number(testimonialForm.rating) || 5)),
        is_active: testimonialForm.is_active,
      };

      if (editingTestimonialId) {
        const { data, error } = await supabase
          .from('testimonials')
          .update(payload)
          .eq('id', editingTestimonialId)
          .select('*')
          .single();
        if (error) throw error;
        const updated = data as Testimonial;
        setTestimonials((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        showToast('Testimonial updated', 'success');
      } else {
        const { data, error } = await supabase
          .from('testimonials')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        setTestimonials((prev) => [...prev, data as Testimonial]);
        showToast('Testimonial added', 'success');
      }
      const freshForm = emptyTestimonialForm();
      testimonialBaselineRef.current = JSON.stringify(freshForm);
      setEditingTestimonialId(null);
      setTestimonialForm(freshForm);
      clearDraft(TESTIMONIAL_FORM_DRAFT_KEY);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save testimonial', 'error');
    } finally {
      setSavingTestimonial(false);
    }
  };

  const editTestimonial = (item: Testimonial) => {
    const nextForm: TestimonialForm = {
      author_name: item.author_name,
      author_role: item.author_role || '',
      quote: item.quote,
      rating: String(item.rating),
      is_active: item.is_active,
    };
    setEditingTestimonialId(item.id);
    testimonialBaselineRef.current = JSON.stringify(nextForm);
    setTestimonialForm(nextForm);
    clearDraft(TESTIMONIAL_FORM_DRAFT_KEY);
  };

  const cancelTestimonialEdit = () => {
    const freshForm = emptyTestimonialForm();
    setEditingTestimonialId(null);
    testimonialBaselineRef.current = JSON.stringify(freshForm);
    setTestimonialForm(freshForm);
    clearDraft(TESTIMONIAL_FORM_DRAFT_KEY);
  };

  const deleteTestimonial = async (item: Testimonial) => {
    if (!window.confirm(`Delete testimonial from ${item.author_name}?`)) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from('testimonials').delete().eq('id', item.id);
      if (error) throw error;
      setTestimonials((prev) => prev.filter((row) => row.id !== item.id));
      if (editingTestimonialId === item.id) {
        const freshForm = emptyTestimonialForm();
        testimonialBaselineRef.current = JSON.stringify(freshForm);
        setEditingTestimonialId(null);
        setTestimonialForm(freshForm);
        clearDraft(TESTIMONIAL_FORM_DRAFT_KEY);
      }
      showToast('Testimonial deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete testimonial', 'error');
    }
  };

  // --------------------------------------------------------------------------
  // Social posts
  // --------------------------------------------------------------------------
  const saveSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!socialForm.image_url.trim()) {
      showToast('An image is required for a social post', 'error');
      return;
    }
    if (!isSupabaseConfigured()) {
      showToast('Connect Supabase to save social posts', 'error');
      return;
    }
    setSavingSocial(true);
    try {
      const supabase = createClient();
      const payload = {
        image_url: socialForm.image_url.trim(),
        caption: socialForm.caption.trim() || null,
        link_url: socialForm.link_url.trim() || null,
        sort_order: Number(socialForm.sort_order) || 0,
        is_active: socialForm.is_active,
      };

      if (editingSocialId) {
        const { data, error } = await supabase
          .from('social_posts')
          .update(payload)
          .eq('id', editingSocialId)
          .select('*')
          .single();
        if (error) throw error;
        const updated = data as SocialPost;
        setSocialPosts((prev) =>
          prev
            .map((item) => (item.id === updated.id ? updated : item))
            .sort((a, b) => a.sort_order - b.sort_order)
        );
        showToast('Social post updated', 'success');
      } else {
        const { data, error } = await supabase
          .from('social_posts')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        const created = data as SocialPost;
        setSocialPosts((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order)
        );
        showToast('Social post added', 'success');
      }
      const freshForm = emptySocialForm(socialPosts.length + 1);
      socialBaselineRef.current = JSON.stringify(freshForm);
      setEditingSocialId(null);
      setSocialForm(freshForm);
      clearDraft(SOCIAL_FORM_DRAFT_KEY);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save social post', 'error');
    } finally {
      setSavingSocial(false);
    }
  };

  const editSocial = (item: SocialPost) => {
    const nextForm: SocialForm = {
      image_url: item.image_url,
      caption: item.caption || '',
      link_url: item.link_url || '',
      sort_order: String(item.sort_order),
      is_active: item.is_active,
    };
    setEditingSocialId(item.id);
    socialBaselineRef.current = JSON.stringify(nextForm);
    setSocialForm(nextForm);
    clearDraft(SOCIAL_FORM_DRAFT_KEY);
  };

  const cancelSocialEdit = () => {
    const freshForm = emptySocialForm(socialPosts.length);
    setEditingSocialId(null);
    socialBaselineRef.current = JSON.stringify(freshForm);
    setSocialForm(freshForm);
    clearDraft(SOCIAL_FORM_DRAFT_KEY);
  };

  const deleteSocial = async (item: SocialPost) => {
    if (!window.confirm('Delete this social post?')) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.from('social_posts').delete().eq('id', item.id);
      if (error) throw error;
      setSocialPosts((prev) => prev.filter((row) => row.id !== item.id));
      if (editingSocialId === item.id) {
        const freshForm = emptySocialForm(socialPosts.length);
        socialBaselineRef.current = JSON.stringify(freshForm);
        setEditingSocialId(null);
        setSocialForm(freshForm);
        clearDraft(SOCIAL_FORM_DRAFT_KEY);
      }
      showToast('Social post deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete social post', 'error');
    }
  };

  // --------------------------------------------------------------------------
  // Homepage copy (page_content slug "home")
  // --------------------------------------------------------------------------
  const saveHomeCopy = async () => {
    if (!isSupabaseConfigured()) {
      showToast('Connect Supabase to save homepage copy', 'error');
      return;
    }
    setSavingCopy(true);
    try {
      const ok = await copyAuto.saveNow();
      if (ok) showToast('Homepage copy saved', 'success');
    } finally {
      setSavingCopy(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-border-subtle shadow-card p-10 text-center text-[14px] text-text-secondary">
        Loading homepage contentâ€¦
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Hero Slides */}
      <section className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-5">
        <div>
          <h2 className="font-display text-[22px] text-text-primary">Hero Slides</h2>
          <p className="text-[13px] text-text-secondary">
            The large banner carousel at the top of the homepage. Active slides rotate automatically.
          </p>
        </div>

        {slides.length === 0 ? (
          <p className="text-[14px] text-text-secondary">
            No hero slides yet. Add one below to replace the default brand banner.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle border border-border-subtle rounded-lg">
            {slides.map((slide) => (
              <div key={slide.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.image_url}
                    alt={slide.heading}
                    className="w-20 h-14 rounded-md object-cover bg-background-secondary shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-text-primary truncate">{slide.heading}</p>
                    <p className="text-[12px] text-text-secondary truncate">
                      {slide.subheading || 'No subheading'} Â· CTA: {slide.cta_text} ({slide.cta_link})
                    </p>
                    <p className="text-[11px] text-text-secondary">
                      Order {slide.sort_order} Â· {slide.is_active ? 'Active' : 'Hidden'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => editSlide(slide)}
                    className="p-2 text-text-secondary hover:text-royal_purple rounded-lg cursor-pointer"
                    title="Edit slide"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSlide(slide)}
                    className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                    title="Delete slide"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={saveSlide} className="border border-border-subtle rounded-xl p-5 space-y-4 bg-background-secondary/30">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[18px] text-text-primary">
              {editingSlideId ? 'Edit Hero Slide' : 'Add Hero Slide'}
            </h3>
            {editingSlideId && (
              <button
                type="button"
                onClick={cancelSlideEdit}
                className="text-[13px] text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          <ImageUrlInput
            label="Background Image"
            value={slideForm.image_url || null}
            onChange={(value) => setSlideForm((prev) => ({ ...prev, image_url: value || '' }))}
            previewClassName="w-16 h-16"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Image Alt Text"
              value={slideForm.image_alt}
              onChange={(e) => setSlideForm((prev) => ({ ...prev, image_alt: e.target.value }))}
            />
            <Input
              label="Eyebrow Label (optional)"
              value={slideForm.eyebrow}
              onChange={(e) => setSlideForm((prev) => ({ ...prev, eyebrow: e.target.value }))}
            />
            <Input
              label="Heading"
              value={slideForm.heading}
              onChange={(e) => setSlideForm((prev) => ({ ...prev, heading: e.target.value }))}
            />
            <Input
              label="Subheading (optional)"
              value={slideForm.subheading}
              onChange={(e) => setSlideForm((prev) => ({ ...prev, subheading: e.target.value }))}
            />
            <Input
              label="Button Text"
              value={slideForm.cta_text}
              onChange={(e) => setSlideForm((prev) => ({ ...prev, cta_text: e.target.value }))}
            />
            <Input
              label="Button Link"
              value={slideForm.cta_link}
              onChange={(e) => setSlideForm((prev) => ({ ...prev, cta_link: e.target.value }))}
            />
            <Input
              label="Secondary Button Text (optional)"
              value={slideForm.secondary_cta_text}
              onChange={(e) =>
                setSlideForm((prev) => ({ ...prev, secondary_cta_text: e.target.value }))
              }
            />
            <Input
              label="Secondary Button Link (optional)"
              value={slideForm.secondary_cta_link}
              onChange={(e) =>
                setSlideForm((prev) => ({ ...prev, secondary_cta_link: e.target.value }))
              }
            />
            <Input
              label="Sort Order"
              type="number"
              value={slideForm.sort_order}
              onChange={(e) => setSlideForm((prev) => ({ ...prev, sort_order: e.target.value }))}
            />
            <label className="flex items-center gap-2 text-[14px] text-text-primary cursor-pointer self-end pb-3">
              <input
                type="checkbox"
                checked={slideForm.is_active}
                onChange={(e) =>
                  setSlideForm((prev) => ({ ...prev, is_active: e.target.checked }))
                }
                className="accent-accent"
              />
              Show on storefront
            </label>
          </div>

          <Button type="submit" variant="primary" isLoading={savingSlide}>
            <Plus className="w-4 h-4" />
            {editingSlideId ? 'Update Slide' : 'Add Slide'}
          </Button>
        </form>
      </section>

      {/* Promo Banner */}
      <section className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-[22px] text-text-primary">Promotional Banner</h2>
            <p className="text-[13px] text-text-secondary">
              Seasonal offer strip with optional countdown. Leave inactive to hide it.
            </p>
          </div>
          {banner?.id && (
            <button
              type="button"
              onClick={() => void removeBanner()}
              className="text-[13px] font-medium text-destructive hover:underline cursor-pointer shrink-0"
            >
              Remove banner
            </button>
          )}
        </div>

        <form onSubmit={saveBanner} className="space-y-4">
          <ImageUrlInput
            label="Banner Background Image (optional)"
            value={bannerForm.image_url || null}
            onChange={(value) => setBannerForm((prev) => ({ ...prev, image_url: value || '' }))}
            previewClassName="w-16 h-16"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Title"
              value={bannerForm.title}
              onChange={(e) => setBannerForm((prev) => ({ ...prev, title: e.target.value }))}
            />
            <Input
              label="Subtitle"
              value={bannerForm.subtitle}
              onChange={(e) => setBannerForm((prev) => ({ ...prev, subtitle: e.target.value }))}
            />
            <Input
              label="Button Text"
              value={bannerForm.cta_text}
              onChange={(e) => setBannerForm((prev) => ({ ...prev, cta_text: e.target.value }))}
            />
            <Input
              label="Button Link"
              value={bannerForm.cta_link}
              onChange={(e) => setBannerForm((prev) => ({ ...prev, cta_link: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Start Date (optional)</label>
              <input
                type="datetime-local"
                value={bannerForm.start_date}
                onChange={(e) =>
                  setBannerForm((prev) => ({ ...prev, start_date: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-lg border border-border-subtle text-[14px] bg-white"
              />
            </div>
            <div>
              <label className={labelClass}>End Date / Countdown (optional)</label>
              <input
                type="datetime-local"
                value={bannerForm.end_date}
                onChange={(e) =>
                  setBannerForm((prev) => ({ ...prev, end_date: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-lg border border-border-subtle text-[14px] bg-white"
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-[14px] text-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={bannerForm.is_active}
                onChange={(e) =>
                  setBannerForm((prev) => ({ ...prev, is_active: e.target.checked }))
                }
                className="accent-accent"
              />
              Show on storefront
            </label>
            <Button type="submit" variant="primary" isLoading={savingBanner}>
              {banner?.id ? 'Save Banner' : 'Create Banner'}
            </Button>
          </div>
        </form>
      </section>

      {/* Testimonials */}
      <section className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-5">
        <div>
          <h2 className="font-display text-[22px] text-text-primary">Testimonials</h2>
          <p className="text-[13px] text-text-secondary">
            Customer quotes shown on the homepage. The section hides when there are no active testimonials.
          </p>
        </div>

        {testimonials.length === 0 ? (
          <p className="text-[14px] text-text-secondary">No testimonials yet.</p>
        ) : (
          <div className="divide-y divide-border-subtle border border-border-subtle rounded-lg">
            {testimonials.map((item) => (
              <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-text-primary">
                    {item.author_name}
                    {item.author_role ? (
                      <span className="text-text-secondary font-normal"> Â· {item.author_role}</span>
                    ) : null}
                  </p>
                  <p className="text-[13px] text-text-secondary mt-1">&ldquo;{item.quote}&rdquo;</p>
                  <p className="text-[11px] text-text-secondary mt-1">
                    {item.rating}/5 Â· {item.is_active ? 'Active' : 'Hidden'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => editTestimonial(item)}
                    className="p-2 text-text-secondary hover:text-royal_purple rounded-lg cursor-pointer"
                    title="Edit testimonial"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTestimonial(item)}
                    className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                    title="Delete testimonial"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={saveTestimonial} className="border border-border-subtle rounded-xl p-5 space-y-4 bg-background-secondary/30">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[18px] text-text-primary">
              {editingTestimonialId ? 'Edit Testimonial' : 'Add Testimonial'}
            </h3>
            {editingTestimonialId && (
              <button
                type="button"
                onClick={cancelTestimonialEdit}
                className="text-[13px] text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Author Name"
              value={testimonialForm.author_name}
              onChange={(e) =>
                setTestimonialForm((prev) => ({ ...prev, author_name: e.target.value }))
              }
            />
            <Input
              label="Author Role / Location (optional)"
              value={testimonialForm.author_role}
              onChange={(e) =>
                setTestimonialForm((prev) => ({ ...prev, author_role: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelClass}>Quote</label>
            <textarea
              rows={3}
              value={testimonialForm.quote}
              onChange={(e) =>
                setTestimonialForm((prev) => ({ ...prev, quote: e.target.value }))
              }
              className={textareaClass}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Input
              label="Rating (1â€“5)"
              type="number"
              min={1}
              max={5}
              value={testimonialForm.rating}
              onChange={(e) =>
                setTestimonialForm((prev) => ({ ...prev, rating: e.target.value }))
              }
            />
            <label className="flex items-center gap-2 text-[14px] text-text-primary cursor-pointer pb-3">
              <input
                type="checkbox"
                checked={testimonialForm.is_active}
                onChange={(e) =>
                  setTestimonialForm((prev) => ({ ...prev, is_active: e.target.checked }))
                }
                className="accent-accent"
              />
              Show on storefront
            </label>
          </div>
          <Button type="submit" variant="primary" isLoading={savingTestimonial}>
            <Plus className="w-4 h-4" />
            {editingTestimonialId ? 'Update Testimonial' : 'Add Testimonial'}
          </Button>
        </form>
      </section>

      {/* Social posts */}
      <section className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-5">
        <div>
          <h2 className="font-display text-[22px] text-text-primary">Social / Lifestyle Gallery</h2>
          <p className="text-[13px] text-text-secondary">
            Image grid shown on the homepage. The section hides when there are no active posts.
          </p>
        </div>

        {socialPosts.length === 0 ? (
          <p className="text-[14px] text-text-secondary">No social posts yet.</p>
        ) : (
          <div className="divide-y divide-border-subtle border border-border-subtle rounded-lg">
            {socialPosts.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={item.caption || 'Social post'}
                    className="w-14 h-14 rounded-md object-cover bg-background-secondary shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[14px] text-text-primary truncate">
                      {item.caption || 'No caption'}
                    </p>
                    <p className="text-[12px] text-text-secondary truncate">
                      {item.link_url || 'No link'} Â· Order {item.sort_order} Â·{' '}
                      {item.is_active ? 'Active' : 'Hidden'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => editSocial(item)}
                    className="p-2 text-text-secondary hover:text-royal_purple rounded-lg cursor-pointer"
                    title="Edit social post"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSocial(item)}
                    className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                    title="Delete social post"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={saveSocial} className="border border-border-subtle rounded-xl p-5 space-y-4 bg-background-secondary/30">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[18px] text-text-primary">
              {editingSocialId ? 'Edit Social Post' : 'Add Social Post'}
            </h3>
            {editingSocialId && (
              <button
                type="button"
                onClick={cancelSocialEdit}
                className="text-[13px] text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>
          <ImageUrlInput
            label="Post Image"
            value={socialForm.image_url || null}
            onChange={(value) => setSocialForm((prev) => ({ ...prev, image_url: value || '' }))}
            previewClassName="w-16 h-16"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Caption (optional)"
              value={socialForm.caption}
              onChange={(e) => setSocialForm((prev) => ({ ...prev, caption: e.target.value }))}
            />
            <Input
              label="Link URL (optional)"
              value={socialForm.link_url}
              onChange={(e) => setSocialForm((prev) => ({ ...prev, link_url: e.target.value }))}
            />
            <Input
              label="Sort Order"
              type="number"
              value={socialForm.sort_order}
              onChange={(e) =>
                setSocialForm((prev) => ({ ...prev, sort_order: e.target.value }))
              }
            />
            <label className="flex items-center gap-2 text-[14px] text-text-primary cursor-pointer self-end pb-3">
              <input
                type="checkbox"
                checked={socialForm.is_active}
                onChange={(e) =>
                  setSocialForm((prev) => ({ ...prev, is_active: e.target.checked }))
                }
                className="accent-accent"
              />
              Show on storefront
            </label>
          </div>
          <Button type="submit" variant="primary" isLoading={savingSocial}>
            <Plus className="w-4 h-4" />
            {editingSocialId ? 'Update Social Post' : 'Add Social Post'}
          </Button>
        </form>
      </section>

      {/* Homepage Copy */}
      <section className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] text-text-primary">Homepage Copy & Sections</h2>
            <p className="text-[13px] text-text-secondary">
              Edit the headings, labels, newsletter copy, and trust badges across the homepage.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <Button
              type="button"
              variant="primary"
              isLoading={savingCopy}
              onClick={() => void saveHomeCopy()}
            >
              Save Homepage Copy
            </Button>
            <AutoSaveStatus
              status={copyAuto.status}
              error={copyAuto.error}
              onRetry={() => void copyAuto.saveNow()}
            />
          </div>
        </div>
        <HomepageCopyEditor value={homeCopy} onChange={setHomeCopy} />
        <div className="flex justify-end pt-2">
          <Button type="button" variant="primary" isLoading={savingCopy} onClick={() => void saveHomeCopy()}>
            Save Homepage Copy
          </Button>
        </div>
      </section>
    </div>
  );
}
