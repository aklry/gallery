import { ApiProperty } from '@nestjs/swagger'
import { UserActionStatus } from '@prisma/client'
import { IsEnum, IsNotEmpty, IsString } from 'class-validator'

export class CreatePictureLikeDto {
    @IsNotEmpty()
    @IsString()
    @ApiProperty({ description: '图片id', required: true })
    pictureId: string
    @IsNotEmpty()
    @IsEnum(UserActionStatus)
    @ApiProperty({ description: '点赞状态', required: true, enum: UserActionStatus })
    status: UserActionStatus
}
