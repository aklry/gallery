import { ApiProperty } from '@nestjs/swagger'
import { IsString, IsNotEmpty } from 'class-validator'

export class ReadMessageDto {
    @ApiProperty({ description: '消息id', required: true })
    @IsString()
    @IsNotEmpty({ message: '消息id不能为空' })
    id: string
}
