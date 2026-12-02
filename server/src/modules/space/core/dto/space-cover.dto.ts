import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator'

export class SetSpaceCoverDto {
    @ApiProperty({ type: String, nullable: true, description: '空间内的图片 ID，null 恢复自动封面' })
    @ValidateIf((_, value) => value !== null)
    @IsString()
    @IsNotEmpty()
    @MaxLength(191)
    pictureId: string | null
}
