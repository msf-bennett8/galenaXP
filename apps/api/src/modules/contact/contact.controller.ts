import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ContactService } from './contact.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';

@Controller('api/v1/contact')
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  /** Public — the contact page submits here. Rate-limited (10/min). */
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async create(@Body() body: unknown) {
    return this.contact.create(body);
  }

  /** Admin/superadmin — list submissions. */
  @Get()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  async list(@Query('status') status?: string) {
    return this.contact.list(status);
  }
}
