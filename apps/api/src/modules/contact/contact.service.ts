import { Inject, Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@galena-xp/database';
import { CONTACT_CATEGORIES } from '@galena-xp/shared';
import type { CreateContactMessageDto } from './contact.dto';

@Injectable()
export class ContactService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(dto: CreateContactMessageDto) {
    // Honeypot: bots fill the hidden "website" field.
    if (dto.website && dto.website.length > 0) {
      throw new BadRequestException('Invalid submission');
    }
    // Time-trap: humans take >2s to fill the form.
    if (typeof dto.renderedAt === 'number') {
      const elapsed = Date.now() - dto.renderedAt;
      if (elapsed >= 0 && elapsed < 2000) {
        throw new BadRequestException('Submission too fast');
      }
    }
    if (!(CONTACT_CATEGORIES as readonly string[]).includes(dto.category)) {
      throw new BadRequestException('Unknown category');
    }
    const phone = dto.phone && dto.phone.trim().length > 0 ? dto.phone.trim() : null;
    return this.prisma.contactMessage.create({
      data: {
        name: dto.name.trim(),
        email: dto.email.trim().toLowerCase(),
        phone,
        category: dto.category,
        subject: dto.subject.trim(),
        message: dto.message.trim(),
      },
      select: { id: true, createdAt: true },
    });
  }

  async list(status?: string) {
    return this.prisma.contactMessage.findMany({
      where: { deletedAt: null, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
