import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator'

export class UploadPictureDto {
    @IsNotEmpty()
    @IsString()
    @IsOptional()
    @ApiProperty({ description: '图片id(用于修改)', required: false })
    id?: string
    @IsNotEmpty()
    @IsString()
    @IsOptional()
    @ApiProperty({ description: '空间id', required: false })
    spaceId?: string

    @ApiProperty({ description: '空间照片重试标识', required: false })
    @IsOptional()
    @Matches(/^[a-z0-9]{16,64}$/)
    submissionKey?: string
}
