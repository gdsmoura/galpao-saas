import {
  IsHexColor,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateStageDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  @Min(0)
  order: number;

  @IsHexColor()
  @IsOptional()
  color?: string;
}

export class UpdateStageDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsHexColor()
  @IsOptional()
  color?: string;
}

export class ReorderStagesDto {
  @IsString({ each: true })
  stageIds: string[];
}
