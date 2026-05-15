import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString } from 'class-validator'

export class SignInDto {
    @ApiPropertyOptional({ description: '签到日期，格式 YYYY-MM-DD，不传默认为今天' })
    @IsOptional()
    @IsString()
    date?: string
}
