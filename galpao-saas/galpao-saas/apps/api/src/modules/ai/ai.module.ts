import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AI_REPLY_QUEUE } from '../../common/queue/queue.module';
import { AiAgentService } from './ai-agent.service';
import { KnowledgeService } from './knowledge.service';
import { AiReplyService } from './ai-reply.service';
import { AiReplyProcessor } from './ai-reply.processor';
import { AiController } from './ai.controller';
import { OpenAiService } from './openai.service';
import { WhatsappModule } from '../whatsapp/whatsapp.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: AI_REPLY_QUEUE }),
    forwardRef(() => WhatsappModule),
  ],
  providers: [
    AiAgentService,
    KnowledgeService,
    AiReplyService,
    AiReplyProcessor,
    OpenAiService,
  ],
  controllers: [AiController],
  exports: [AiReplyService],
})
export class AiModule {}
