/** Page editing on the site (plan Task 16): which collections can be edited here, their
 *  fields, and turning a submitted form into checked content data. */
import { checkData, type Collection } from './content';

export type EditableCollection = 'page' | 'council' | 'document';

export interface FieldSpec {
  key: string;
  label: string;
  hint?: string;
  kind: 'text' | 'markdown' | 'link';
  required?: boolean;
}

export interface CollectionSpec {
  id: EditableCollection;
  label: string;
  entryLabel: string;
  /** List collections let editors add and delete entries; menu pages only the IT Director. */
  list: boolean;
  publicPath: (slug: string) => string;
  fields: FieldSpec[];
  upload?: boolean;
}

export const COLLECTIONS: Record<EditableCollection, CollectionSpec> = {
  page: {
    id: 'page',
    label: 'Council pages',
    entryLabel: 'page',
    list: false,
    publicPath: (slug) => `/${slug}/`,
    fields: [
      { key: 'title', label: 'Page title', kind: 'text', required: true },
      { key: 'body_md', label: 'Text', kind: 'markdown' },
    ],
  },
  council: {
    id: 'council',
    label: 'Council members',
    entryLabel: 'member',
    list: true,
    publicPath: () => '/council/',
    fields: [
      { key: 'name', label: 'Name', kind: 'text', required: true },
      { key: 'role', label: 'Position', hint: 'For example, VP Internal.', kind: 'text', required: true },
    ],
  },
  document: {
    id: 'document',
    label: 'Documents',
    entryLabel: 'document',
    list: true,
    publicPath: () => '/documents/',
    upload: true,
    fields: [
      { key: 'title', label: 'Title', kind: 'text', required: true },
      { key: 'url', label: 'Link', hint: 'A web address (https://...), or upload a file below instead.', kind: 'link' },
    ],
  },
};

export const isEditable = (c: string): c is EditableCollection => Object.hasOwn(COLLECTIONS, c);

/** Files page editors may upload to the public site-media bucket. */
export const UPLOAD_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};
export const UPLOAD_MAX = 20 * 1024 * 1024;

export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
}

/** A storage path for an upload, or an error message. */
export function uploadPath(fileName: string, size: number, now = Date.now()): { path: string; type: string } | { error: string } {
  const ext = (fileName.split('.').pop() ?? '').toLowerCase();
  const type = UPLOAD_TYPES[ext];
  if (!type) return { error: 'Upload a PDF, Word, Excel, PowerPoint, PNG or JPG file.' };
  if (size > UPLOAD_MAX) return { error: 'That file is over 20 MB.' };
  if (size === 0) return { error: 'That file is empty.' };
  const base = slugify(fileName.replace(/\.[^.]*$/, ''));
  return { path: `documents/${base}-${now.toString(36)}.${ext}`, type };
}

/** The submitted fields as checked data; null with a message when something is missing. */
export function formToData(spec: CollectionSpec, form: FormData, extra: Record<string, string> = {}): { data: unknown } | { error: string } {
  const raw: Record<string, string> = {};
  for (const f of spec.fields) raw[f.key] = String(form.get(f.key) ?? '').trim();
  Object.assign(raw, extra);
  for (const f of spec.fields) if (f.required && !raw[f.key]) return { error: `${f.label} is required.` };
  if (spec.id === 'document' && raw.url && !/^https?:\/\/\S+$/i.test(raw.url) && !/^\/[^/\\]\S*$/.test(raw.url)) {
    return { error: 'The link must start with https:// (or upload a file instead).' };
  }
  for (const k of Object.keys(raw)) if (!raw[k]) delete raw[k];
  const data = checkData(spec.id as Collection, raw);
  if (!data) return { error: spec.id === 'document' ? 'Add a link or upload a file.' : 'Fill in every required field.' };
  return { data };
}
