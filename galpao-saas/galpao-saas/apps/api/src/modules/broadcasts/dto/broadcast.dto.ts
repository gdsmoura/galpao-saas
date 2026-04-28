import { IsArray, IsNotEmpty, IsString } from 'class-validator';

export class CreateBroadcastDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  message: string;

  @IsArray()
  @IsString({ each: true })
  contactIds: string[];
}
