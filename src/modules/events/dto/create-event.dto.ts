import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEventDto {
  @ApiProperty({ example: 'Новогодняя акция' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Текст главного меню / приветствия (/start)' })
  @IsOptional()
  @IsString()
  menuText?: string | null;

  @ApiPropertyOptional({ description: 'Текст страницы выбора тарифов' })
  @IsOptional()
  @IsString()
  plansText?: string | null;

  @ApiPropertyOptional({ description: 'Сразу активировать (деактивирует остальные)' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
