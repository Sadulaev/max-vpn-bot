import { IsString, IsNumber, IsOptional, IsBoolean, IsIn, Min, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEventPlanDto {
  @ApiProperty({ enum: ['standard', 'anti-throttling'] })
  @IsIn(['standard', 'anti-throttling'])
  planType!: 'standard' | 'anti-throttling';

  @ApiProperty({ description: 'Название тарифа' })
  @IsString()
  @MaxLength(255)
  label!: string;

  @ApiProperty({ description: 'Количество месяцев (0 для антиглушилки)' })
  @IsNumber()
  @Min(0)
  months!: number;

  @ApiProperty({ description: 'Цена в рублях' })
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiPropertyOptional({ description: 'Лимит трафика в ГБ (0 = безлимит)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  dataLimitGB?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isMain?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}
