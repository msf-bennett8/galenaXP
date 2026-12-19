import { groupDocs } from '@/lib/docs-groups';
import type { DocMeta } from '@/lib/docs';

describe('groupDocs', () => {
  const sample: DocMeta[] = [
    { slug: 'architecture/overview', group: 'Architecture', title: 'Overview', summary: 'x', empty: false },
    { slug: 'legal/terms', group: 'Legal', title: 'Terms', summary: 'y', empty: false },
    { slug: 'runbooks/backup-restore', group: 'Runbooks', title: 'Backup', summary: 'z', empty: true },
  ];

  it('groups docs by canonical group', () => {
    const g = groupDocs(sample);
    expect(g.Architecture).toHaveLength(1);
    expect(g.Legal).toHaveLength(1);
    expect(g.Runbooks).toHaveLength(1);
    expect(g.Deployment).toHaveLength(0);
  });

  it('preserves the empty flag', () => {
    const g = groupDocs(sample);
    expect(g.Runbooks[0]?.empty).toBe(true);
  });
});
