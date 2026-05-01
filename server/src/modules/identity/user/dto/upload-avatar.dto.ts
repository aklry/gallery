import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator'

export class UploadAvatarDto {
    @ApiPropertyOptional({ description: '头像前缀-存储的文件夹名称' })
    @IsString()
    @IsOptional()
    prefix?: string
}

export class UploadAvatarUrlDto extends UploadAvatarDto {
    @ApiProperty({ description: '头像 URL' })
    @IsUrl()
    @IsNotEmpty()
    url: string
}
