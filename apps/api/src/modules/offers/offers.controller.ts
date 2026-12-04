import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { OffersService } from './offers.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';

const createSchema = z.object({
  name: z.string().min(1).max(50),
  durationMinutes: z.number().int().positive(),
  price: z.number().int().nonnegative(),
  description: z.string().max(200).optional(),
});

@Controller('offers')
@UseGuards(AdminJwtGuard, RolesGuard)
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Get('presets')
  list() { return this.offers.listPresets(); }

  @Post('presets')
  @RequireRoles('admin', 'superadmin')
  create(@Body() body: unknown) {
    return this.offers.createPreset(createSchema.parse(body));
  }

  @Post('presets/:name/deactivate')
  @RequireRoles('admin', 'superadmin')
  deactivate(@Param('name') name: string) {
    return this.offers.deactivate(name);
  }
}