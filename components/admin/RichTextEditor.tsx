'use client';

import React from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Italic, List, ListOrdered } from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
}

export function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  if (!editor) {
    return <div className="h-40 rounded-lg skeleton-shimmer" />;
  }

  return (
    <div className="border border-border-subtle rounded-lg overflow-hidden bg-white">
      <div className="flex items-center gap-1 px-3 py-2 border-b border-border-subtle bg-admin-content">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-1.5 rounded cursor-pointer ${
            editor.isActive('bold') ? 'bg-black/10 text-text-primary' : 'text-text-secondary'
          }`}
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-1.5 rounded cursor-pointer ${
            editor.isActive('italic') ? 'bg-black/10 text-text-primary' : 'text-text-secondary'
          }`}
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-1.5 rounded cursor-pointer ${
            editor.isActive('bulletList') ? 'bg-black/10 text-text-primary' : 'text-text-secondary'
          }`}
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`p-1.5 rounded cursor-pointer ${
            editor.isActive('orderedList') ? 'bg-black/10 text-text-primary' : 'text-text-secondary'
          }`}
        >
          <ListOrdered className="w-4 h-4" />
        </button>
      </div>
      <EditorContent
        editor={editor}
        className="p-4 min-h-[140px] prose prose-sm max-w-none focus:outline-none"
      />
    </div>
  );
}
