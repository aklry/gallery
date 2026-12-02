import { IsOptional, IsString, Matches, MaxLength } from 'class-validator'

export const PUBLIC_PICTURE_MAX_BYTES = 10 * 1024 * 1024

export class PublishPictureDto {
    @Matches(/^[a-z0-9]{16,64}$/)
    submissionKey: string

    @IsString()
    @Matches(/\S/, { message: '请输入图片标题' })
    @MaxLength(80)
    name: string

    @IsString()
    @Matches(/\S/, { message: '请选择图片分类' })
    @MaxLength(64)
    category: string

    @IsString()
    @IsOptional()
    @MaxLength(256)
    introduction?: string

    @IsString()
    @IsOptional()
    @MaxLength(160)
    tags?: string
}
