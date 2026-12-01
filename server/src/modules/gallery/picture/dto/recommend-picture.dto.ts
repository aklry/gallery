import { ApiProperty } from '@nestjs/swagger'
import { PageRequest } from '@shared/common/page.dto'
import {
    ArrayMaxSize,
    ArrayMinSize,
    IsArray,
    IsInt,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    Min
} from 'class-validator'

export class RecommendPictureDto extends PageRequest {
    @ApiProperty({ description: '推荐场景', required: false, default: 'home' })
    scene?: string

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID('4')
    feedId?: string

    @ApiProperty({ required: false })
    @IsOptional()
    @IsInt()
    @Min(0)
    cursor?: number
}

export class RecommendationExposureDto {
    @ApiProperty()
    @IsUUID('4')
    feedId: string

    @ApiProperty({ type: [String] })
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(20)
    @IsString({ each: true })
    @MaxLength(256, { each: true })
    pictureIds: string[]
}
