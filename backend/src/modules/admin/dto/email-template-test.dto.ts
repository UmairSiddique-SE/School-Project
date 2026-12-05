import { IsEmail, MaxLength } from 'class-validator';

export class EmailTemplateTestDto {
  @IsEmail()
  @MaxLength(254)
  to!: string;
}
