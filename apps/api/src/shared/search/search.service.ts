import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const INDEXES = {
  players: 'gxp_players',
  sessions: 'gxp_sessions',
  notes: 'gxp_notes',
} as const;

type MeiliClient = {
  createIndex: (name: string, opts: { primaryKey: string }) => Promise<unknown>;
  index: (name: string) => {
    updateSearchableAttributes: (attrs: string[]) => Promise<unknown>;
    addDocuments: (docs: Record<string, unknown>[]) => Promise<unknown>;
    deleteDocument: (id: string) => Promise<unknown>;
    search: (q: string, opts: { limit: number }) => Promise<{ hits: unknown[] }>;
  };
};

/**
 * Load the ESM-only meilisearch package from CommonJS context.
 * The eval wrapper prevents TypeScript from compiling import() into require(),
 * which would fail with ERR_REQUIRE_ESM at runtime.
 */
async function loadMeilisearch(): Promise<{ Meilisearch: new (opts: { host: string; apiKey?: string }) => MeiliClient }> {
  const mod = (await eval(`import('meilisearch')`)) as {
    Meilisearch?: unknown;
    default?: { Meilisearch?: unknown };
  };
  const Ctor = mod.Meilisearch ?? mod.default?.Meilisearch;
  if (!Ctor) throw new Error('meilisearch: Meilisearch export not found');
  return { Meilisearch: Ctor as new (opts: { host: string; apiKey?: string }) => MeiliClient };
}

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  private client: MeiliClient | null = null;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const host = this.config.get<string>('MEILI_HOST');
    const apiKey = this.config.get<string>('MEILI_MASTER_KEY');
    if (!host) {
      this.logger.warn('MEILI_HOST not set — search disabled');
      return;
    }

    try {
      const { Meilisearch } = await loadMeilisearch();
      this.client = new Meilisearch({ host, apiKey });

      for (const name of Object.values(INDEXES)) {
        await this.client.createIndex(name, { primaryKey: 'id' }).catch(() => {});
      }
      await this.client.index(INDEXES.players).updateSearchableAttributes(['username', 'instagramHandle']);
      await this.client.index(INDEXES.notes).updateSearchableAttributes(['content', 'tags']);
      this.logger.log('Meilisearch indexes ready');
    } catch (err) {
      this.logger.error(`Meilisearch init failed: ${(err as Error).message}`);
      this.client = null;
    }
  }

  async indexDocument(index: string, doc: Record<string, unknown>) {
    if (!this.client) return;
    try {
      await this.client.index(index).addDocuments([doc]);
    } catch (err) {
      this.logger.warn(`Index ${index} failed: ${(err as Error).message}`);
    }
  }

  async deleteDocument(index: string, id: string) {
    if (!this.client) return;
    try {
      await this.client.index(index).deleteDocument(id);
    } catch (err) {
      this.logger.warn(`Delete ${index}/${id} failed: ${(err as Error).message}`);
    }
  }

  async search(index: string, query: string, limit = 20) {
    if (!this.client) return { hits: [] };
    return this.client.index(index).search(query, { limit });
  }
}