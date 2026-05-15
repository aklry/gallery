import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator'

export class UserLoginByWechatDto {
    @ApiProperty({ description: 'wx.login or uni.login returned code' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(256)
    @Matches(/^\S+$/)
    code: string

    @ApiPropertyOptional({ description: 'WeChat nickname selected or entered by the mini program user' })
    @IsOptional()
    @IsString()
    @MaxLength(256)
    userName?: string

    @ApiPropertyOptional({ description: 'Stable avatar URL uploaded by the mini program client' })
    @IsOptional()
    @IsString()
    @MaxLength(1024)
    userAvatar?: string
}
