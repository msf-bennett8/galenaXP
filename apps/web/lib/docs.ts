import 'server-only';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface DocMeta {
  slug: string;
  group: 'Architecture' | 'Deployment' | 'Runbooks' | 'Legal';
  title: string;
  summary: string;
  /** true when the markdown file exists but has no body yet */
  empty: boolean;
}

export interface Doc extends DocMeta {
  body: string;
}

const DOCS_ROOT = path.resolve(process.cwd(), '..', '..', 'docs');

const GROUP_BY_DIR: Record<string, DocMeta['group']> = {
  architecture: 'Architecture',
  deployment: 'Deployment',
  runbooks: 'Runbooks',
  legal: 'Legal',
};

const GROUP_ORDER: DocMeta['group'][] = ['Architecture', 'Deployment', 'Runbooks', 'Legal'];

/** Human title from a filename: "mpesa-reconciliation" → "M-Pesa Reconciliation". */
function titleFromFile(file: string): string {
  const base = file.replace(/\.md$/i, '');
  return base
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => {
      const lower = w.toLowerCase();
      if (lower === 'mpesa') return 'M-Pesa';
      if (lower === 'pitr') return 'PITR';
      if (lower === 'api') return 'API';
      if (lower === 'cdc') return 'CDC';
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

/** Extract the first H1 or first meaningful paragraph as a summary. */
function summarize(body: string): string {
  const trimmed = body.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return '';
  const withoutFrontmatter = trimmed.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const lines = withoutFrontmatter.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (line.startsWith('# ')) return line.slice(2).trim();
  }
  for (const line of lines) {
    const clean = line.replace(/[#>*_`\[\]]/g, '').trim();
    if (clean.length > 24) return clean.slice(0, 180);
  }
  return '';
}

async function walk(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = await Promise.all(
      entries.map(async (e) => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) return walk(full);
        if (e.isFile() && e.name.toLowerCase().endsWith('.md')) return [full];
        return [];
      }),
    );
    return files.flat();
  } catch {
    return [];
  }
}

export async function getAllDocs(): Promise<DocMeta[]> {
  const files = await walk(DOCS_ROOT);
  const metas: DocMeta[] = [];
  for (const full of files) {
    const rel = path.relative(DOCS_ROOT, full).split(path.sep);
    const dir = rel[0] ?? '';
    const group = GROUP_BY_DIR[dir];
    if (!group) continue;
    const base = rel[rel.length - 1] ?? '';
    const slug = rel.join('/').replace(/\.md$/i, '');
    let body = '';
    try {
      body = await fs.readFile(full, 'utf8');
    } catch {
      body = '';
    }
    const summary = summarize(body);
    metas.push({
      slug,
      group,
      title: summary && summary.length < 80 ? summary : titleFromFile(base),
      summary: summary && summary.length >= 24 ? summary : titleFromFile(base),
      empty: body.replace(/^\uFEFF/, '').trim().length === 0,
    });
  }
  metas.sort((a, b) => {
    const g = GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group);
    return g !== 0 ? g : a.title.localeCompare(b.title);
  });
  return metas;
}

export async function getDocBySlug(slug: string): Promise<Doc | null> {
  const safe = slug.replace(/[^a-z0-9/_-]/gi, '');
  if (!safe || safe.includes('..')) return null;
  const full = path.join(DOCS_ROOT, `${safe}.md`);
  if (!full.startsWith(DOCS_ROOT)) return null;
  try {
    const body = await fs.readFile(full, 'utf8');
    const rel = path.relative(DOCS_ROOT, full).split(path.sep);
    const group = GROUP_BY_DIR[rel[0] ?? ''];
    if (!group) return null;
    const base = rel[rel.length - 1] ?? '';
    const summary = summarize(body);
    return {
      slug: safe,
      group,
      title: summary && summary.length < 80 ? summary : titleFromFile(base),
      summary: summary && summary.length >= 24 ? summary : titleFromFile(base),
      empty: body.replace(/^\uFEFF/, '').trim().length === 0,
      body,
    };
  } catch {
    return null;
  }
}

export function groupDocs(docs: DocMeta[]): Record<DocMeta['group'], DocMeta[]> {
  return {
    Architecture: docs.filter((d) => d.group === 'Architecture'),
    Deployment: docs.filter((d) => d.group === 'Deployment'),
    Runbooks: docs.filter((d) => d.group === 'Runbooks'),
    Legal: docs.filter((d) => d.group === 'Legal'),
  };
}
