import { Module } from '@nestjs/common';
import { RefereesController } from './referees.controller';
import { RefereesService } from './referees.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [RefereesController],
  providers: [RefereesService],
  exports: [RefereesService],
})
export class RefereesModule {}
