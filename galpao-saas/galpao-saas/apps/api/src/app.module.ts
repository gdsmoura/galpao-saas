import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { MessagesModule } from './modules/messages/messages.module';
import { TagsModule } from './modules/tags/tags.module';
import { PipelineModule } from './modules/pipeline/pipeline.module';
import { WhatsappModule } from './modules/whatsapp/whatsapp.module';
import { AiModule } from './modules/ai/ai.module';
import { BroadcastsModule } from './modules/broadcasts/broadcasts.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    QueueModule,
    AuthModule,
    HealthModule,
    ContactsModule,
    ConversationsModule,
    MessagesModule,
    TagsModule,
    PipelineModule,
    DealsModule,
    WhatsappModule,
    AiModule,
    BroadcastsModule,
  ],
})
export class AppModule {}
