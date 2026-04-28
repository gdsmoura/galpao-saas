import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { AI_REPLY_QUEUE } from '../../common/queue/queue.module';
import { AiReplyService, AiReplyJobData } from './ai-reply.service';

@Processor(AI_REPLY_QUEUE)
export class AiReplyProcessor extends WorkerHost {
  private readonly logger = new Logger(AiReplyProcessor.name);

  constructor(private aiReply: AiReplyService) {
    super();
  }

  async process(job: Job<AiReplyJobData>): Promise<void> {
    this.logger.debug(`Gerando resposta IA para conversa ${job.data.conversationId}`);
    await this.aiReply.processReply(job.data);
  }
}
