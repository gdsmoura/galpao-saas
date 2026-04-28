import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { WHATSAPP_WEBHOOK_QUEUE } from '../../common/queue/queue.module';
import { WhatsappService } from './whatsapp.service';
import { WhatsappController } from './whatsapp.controller';
import { WhatsappClientService } from './whatsapp-client.service';
import { WhatsappWebhookProcessor } from './whatsapp-webhook.processor';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: WHATSAPP_WEBHOOK_QUEUE }),
    forwardRef(() => AiModule),
  ],
  providers: [WhatsappService, WhatsappClientService, WhatsappWebhookProcessor],
  controllers: [WhatsappController],
  exports: [WhatsappService, WhatsappClientService],
})
export class WhatsappModule {}
