import { Module } from '@nestjs/common';
import { QuickMatchesService } from './quick-matches.service';
import { QuickMatchesController } from './quick-matches.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [QuickMatchesController],
  providers: [QuickMatchesService],
  exports: [QuickMatchesService],
})
export class QuickMatchesModule {}
