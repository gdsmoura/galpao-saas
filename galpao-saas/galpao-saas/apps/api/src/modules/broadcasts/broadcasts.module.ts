import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { BROADCAST_QUEUE } from '../../common/queue/queue.module';
import { BroadcastsService } from './broadcasts.service';
import { BroadcastsController } from './broadcasts.controller';
import { BroadcastProcessor } from './broadcast.processor';
import { WhatsappClientService } from '../whatsapp/whatsapp-client.service';

@Module({
  imports: [BullModule.registerQueue({
    name: BROADCAST_QUEUE,
    limiter: { max: 1, duration: 300 }, // 1 envio a cada 300ms
  })],
  providers: [BroadcastsService, BroadcastProcessor, WhatsappClientService],
  controllers: [BroadcastsController],
})
export class BroadcastsModule {}
