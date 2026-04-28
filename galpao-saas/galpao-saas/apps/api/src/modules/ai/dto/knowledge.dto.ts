import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateKnowledgeDto {
  @IsString() @IsNotEmpty() content: string;
  @IsString() @IsOptional() title?: string;
  @IsString() @IsOptional() category?: string;
}

export class SearchKnowledgeDto {
  @IsString() @IsNotEmpty() query: string;
}
