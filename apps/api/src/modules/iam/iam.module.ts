import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { IamService } from './iam.service';
import { IamController } from './iam.controller';
import { AdminJwtGuard } from './admin-jwt.guard';
import { OptionalAdminJwtGuard } from './optional-admin-jwt.guard';
import { RolesGuard } from './roles.guard';
import { SuperIdentityGuard } from './super-identity.guard';
import { PlayersModule } from '../players/players.module';

@Global()
@Module({
  imports: [
    PlayersModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: process.env.JWT_SECRET!,
        signOptions: { expiresIn: process.env.JWT_EXPIRES_IN ?? '1h' },
      }),
    }),
  ],
  controllers: [IamController],
  providers: [IamService, AdminJwtGuard, OptionalAdminJwtGuard, RolesGuard, SuperIdentityGuard],
  exports: [IamService, JwtModule, AdminJwtGuard, OptionalAdminJwtGuard, RolesGuard, SuperIdentityGuard],
})
export class IamModule {}
