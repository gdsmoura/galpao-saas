import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateAgentDto {
  @IsString() @IsNotEmpty() name: string;
  @IsString() @IsNotEmpty() behaviorPrompt: string;
  @IsString() @IsOptional() tone?: string;
  @IsString() @IsOptional() rules?: string;
}

export class UpdateAgentDto {
  @IsString() @IsOptional() name?: string;
  @IsString() @IsOptional() behaviorPrompt?: string;
  @IsString() @IsOptional() tone?: string;
  @IsString() @IsOptional() rules?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}
