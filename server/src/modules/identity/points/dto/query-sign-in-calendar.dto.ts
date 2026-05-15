import { ApiProperty } from '@nestjs/swagger'
import { IsNumberString } from 'class-validator'

export class QuerySignInCalendarDto {
    @ApiProperty({ description: '年份' })
    @IsNumberString()
    year: string

    @ApiProperty({ description: '月份 (1-12)' })
    @IsNumberString()
    month: string
}
