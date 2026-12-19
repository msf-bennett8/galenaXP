import { BadRequestException, Injectable } from '@nestjs/common';
import { prisma, PILOT_TENANT_ID } from '@galena-xp/database';
import { CONTACT_CATEGORIES, contactMessageSchema } from '@galena-xp/shared';
import type { ContactMessageInput } from '@galena-xp/shared';

@Injectable()
export class ContactService {
  async create(raw: unknown) {
    const parsed = contactMessageSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    const dto: ContactMessageInput = parsed.data;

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

    return prisma.contactMessage.create({
      data: {
        tenantId: PILOT_TENANT_ID,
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
    return prisma.contactMessage.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        deletedAt: null,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
