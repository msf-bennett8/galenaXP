import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Meilisearch } from 'meilisearch';

export const INDEXES = {
  players: 'gxp_players',
  sessions: 'gxp_sessions',
  notes: 'gxp_notes',
} as const;

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  private client: Meilisearch | null = null;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const host = this.config.get<string>('MEILI_HOST');
    const apiKey = this.config.get<string>('MEILI_MASTER_KEY');
    if (!host) {
      this.logger.warn('MEILI_HOST not set — search disabled');
      return;
    }
    this.client = new Meilisearch({ host, apiKey });

    try {
      for (const name of Object.values(INDEXES)) {
        await this.client.createIndex(name, { primaryKey: 'id' }).catch(() => {});
      }
      await this.client.index(INDEXES.players).updateSearchableAttributes(['username', 'instagramHandle']);
      await this.client.index(INDEXES.notes).updateSearchableAttributes(['content', 'tags']);
      this.logger.log('Meilisearch indexes ready');
    } catch (err) {
      this.logger.error(`Meilisearch init failed: ${(err as Error).message}`);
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