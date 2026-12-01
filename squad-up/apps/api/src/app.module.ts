import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CommunitiesModule } from './communities/communities.module';
import { TournamentsModule } from './tournaments/tournaments.module';
import { TeamsModule } from './teams/teams.module';
import { PlayersModule } from './players/players.module';
import { FixturesModule } from './fixtures/fixtures.module';
import { VenuesModule } from './venues/venues.module';
import { MatchesModule } from './matches/matches.module';
import { RefereesModule } from './referees/referees.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { PaymentsModule } from './payments/payments.module';
import { QuickMatchesModule } from './quick-matches/quick-matches.module';
import { ChatModule } from './chat/chat.module';
import { EmailModule } from './common/email/email.module';
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),
    PrismaModule,
    AuthModule,
    CommunitiesModule,
    TournamentsModule,
    TeamsModule,
    PlayersModule,
    FixturesModule,
    VenuesModule,
    MatchesModule,
    QuickMatchesModule,
    ChatModule,
    RefereesModule,
    AnalyticsModule,
    PaymentsModule,
    EmailModule,
  ],
})
export class AppModule {}
