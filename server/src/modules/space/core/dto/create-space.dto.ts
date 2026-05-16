import { ApiProperty } from '@nestjs/swagger'
import { SpaceLevelEnum } from '../enum'
import { IsEnum, IsNotEmpty, IsNumber, IsString } from 'class-validator'

export class CreateSpaceDto {
    @IsNotEmpty()
    @IsString()
    @ApiProperty({ description: '空间名称', required: true })
    spaceName: string
    @ApiProperty({ description: '空间等级', required: true, enum: SpaceLevelEnum })
    @IsEnum(SpaceLevelEnum, { message: 'spaceLevel must be a valid enum value' })
    spaceLevel: SpaceLevelEnum
    @ApiProperty({ description: '空间类型', required: true, type: Number })
    @IsNumber()
    spaceType: number
}
