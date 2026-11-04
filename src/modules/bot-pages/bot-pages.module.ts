import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlansModule } from '@modules/plans';
import { SubscriptionsModule } from '@modules/subscriptions';
import { EventsModule } from '@modules/events';
import { BotPage, BotState } from '@database/entities';
import { BotPagesService } from './bot-pages.service';
import { BotPagesController } from './bot-pages.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([BotPage, BotState]),
    PlansModule,
    SubscriptionsModule,
    EventsModule,
  ],
  controllers: [BotPagesController],
  providers: [BotPagesService],
  exports: [BotPagesService],
})
export class BotPagesModule {}
