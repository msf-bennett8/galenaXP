import type { DocMeta } from './docs';

export function groupDocs(docs: DocMeta[]): Record<DocMeta['group'], DocMeta[]> {
  return {
    Architecture: docs.filter((d) => d.group === 'Architecture'),
    Deployment: docs.filter((d) => d.group === 'Deployment'),
    Runbooks: docs.filter((d) => d.group === 'Runbooks'),
    Legal: docs.filter((d) => d.group === 'Legal'),
  };
}
