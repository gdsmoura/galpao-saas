import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import IORedis from 'ioredis';

export const WHATSAPP_WEBHOOK_QUEUE = 'whatsapp-webhook';
export const AI_REPLY_QUEUE = 'ai-reply';
export const BROADCAST_QUEUE = 'broadcast';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: new IORedis(config.getOrThrow<string>('REDIS_URL'), {
          maxRetriesPerRequest: null, // obrigatório para workers BullMQ
        }),
      }),
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
