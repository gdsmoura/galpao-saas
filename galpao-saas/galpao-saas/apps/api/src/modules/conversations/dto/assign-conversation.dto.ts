import { IsOptional, IsString } from 'class-validator';

export class AssignConversationDto {
  @IsString()
  @IsOptional()
  agentId: string | null;
}
