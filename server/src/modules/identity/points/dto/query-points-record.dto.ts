import { ApiProperty } from '@nestjs/swagger'
import { IsOptional, IsString } from 'class-validator'
import { PageRequest } from '@shared/common/page.dto'

export class QueryPointsRecordDto extends PageRequest {
    @ApiProperty({ description: '积分记录类型', required: false })
    @IsOptional()
    @IsString()
    type?: string
}
