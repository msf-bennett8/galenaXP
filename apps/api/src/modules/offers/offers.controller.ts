import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { OffersService } from './offers.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { CreatePresetBody, PresetResponse } from './offers.dto';

const createSchema = z.object({
  name: z.string().min(1).max(50),
  durationMinutes: z.number().int().positive(),
  price: z.number().int().nonnegative(),
  description: z.string().max(200).optional(),
});

@ApiTags('offers')
@Controller('offers')
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Get('presets')
  @ApiResponse({ status: 200, type: PresetResponse, isArray: true })
  list(): Promise<PresetResponse[]> {
    return this.offers.listPresets() as unknown as Promise<PresetResponse[]>;
  }

  @Post('presets')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: CreatePresetBody })
  @ApiResponse({ status: 201, type: PresetResponse })
  create(@Body() body: unknown): Promise<PresetResponse> {
    return this.offers.createPreset(createSchema.parse(body)) as unknown as Promise<PresetResponse>;
  }

  @Post('presets/:name/deactivate')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 201, type: PresetResponse })
  deactivate(@Param('name') name: string): Promise<PresetResponse> {
    return this.offers.deactivate(name) as unknown as Promise<PresetResponse>;
  }
}
