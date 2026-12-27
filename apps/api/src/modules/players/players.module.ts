import { Module } from '@nestjs/common';
import { PlayersService } from './players.service';
import { PlayersController } from './players.controller';

@Module({
  // No IamModule import here: the guards + JwtModule are provided by the
  // @Global() IamModule and imported directly by PlayersController. Importing
  // IamModule here would create a cycle (IamModule → PlayersModule → IamModule).
  controllers: [PlayersController],
  providers: [PlayersService],
  exports: [PlayersService],
})
export class PlayersModule {}
