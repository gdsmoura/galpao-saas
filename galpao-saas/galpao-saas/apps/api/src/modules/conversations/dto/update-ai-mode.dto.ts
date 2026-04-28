import { AiMode } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateAiModeDto {
  @IsEnum(AiMode)
  aiMode: AiMode;
}
