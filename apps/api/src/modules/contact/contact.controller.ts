import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { contactMessageSchema } from '@galena-xp/shared';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { ContactService } from './contact.service';
import { CreateContactMessageDto } from './contact.dto';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard } from '../iam/roles.guard';
import { RequireRoles } from '../iam/roles';

@Controller('api/v1/contact')
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  /** Public — the contact page submits here. Rate-limited (10/min per IP). */
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async create(@Body(new ZodValidationPipe(contactMessageSchema)) dto: CreateContactMessageDto) {
    return this.contact.create(dto);
  }

  /** Admin/superadmin — list submissions. */
  @Get()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  async list(@Query('status') status?: string) {
    return this.contact.list(status);
  }
}
