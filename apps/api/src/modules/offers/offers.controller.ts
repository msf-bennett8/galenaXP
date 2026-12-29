import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { OffersService } from './offers.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { OptionalAdminJwtGuard } from '../iam/optional-admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { CreatePresetBody, PresetResponse, SetPopularBody, UpdatePresetBody } from './offers.dto';

const createSchema = z.object({
  name: z.string().min(1).max(50),
  durationMinutes: z.number().int().positive(),
  bufferMinutes: z.number().int().min(0).max(60).optional(),
  price: z.number().int().nonnegative(),
  description: z.string().max(200).optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  durationMinutes: z.number().int().positive().optional(),
  bufferMinutes: z.number().int().min(0).max(60).optional(),
  price: z.number().int().nonnegative().optional(),
  description: z.string().max(200).nullable().optional(),
});

@ApiTags('offers')
@Controller('offers')
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Get('presets')
  @UseGuards(OptionalAdminJwtGuard)
  @ApiResponse({ status: 200, type: PresetResponse, isArray: true })
  list(@Req() req: { user?: { role: string } }): Promise<PresetResponse[]> {
    const includeInactive = req.user?.role === 'admin' || req.user?.role === 'superadmin';
    return this.offers.listPresets(includeInactive) as unknown as Promise<PresetResponse[]>;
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

  @Patch('presets/:name')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: UpdatePresetBody })
  @ApiResponse({ status: 200, type: PresetResponse })
  update(
    @Param('name') name: string,
    @Body() body: UpdatePresetBody,
  ): Promise<PresetResponse> {
    return this.offers.updatePreset(name, updateSchema.parse(body)) as unknown as Promise<PresetResponse>;
  }

  @Post('presets/:name/activate')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 201, type: PresetResponse })
  activate(@Param('name') name: string): Promise<PresetResponse> {
    return this.offers.activate(name) as unknown as Promise<PresetResponse>;
  }

  @Post('presets/:name/deactivate')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 201, type: PresetResponse })
  deactivate(@Param('name') name: string): Promise<PresetResponse> {
    return this.offers.deactivate(name) as unknown as Promise<PresetResponse>;
  }

  @Delete('presets/:name')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200, type: PresetResponse })
  remove(@Param('name') name: string): Promise<PresetResponse> {
    return this.offers.deletePreset(name) as unknown as Promise<PresetResponse>;
  }

  @Patch('presets/:name/popular')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: SetPopularBody })
  @ApiResponse({ status: 200, type: PresetResponse })
  setPopular(
    @Param('name') name: string,
    @Body() body: SetPopularBody,
  ): Promise<PresetResponse> {
    return this.offers.setPopular(name, !!body.popular) as unknown as Promise<PresetResponse>;
  }
}
