import { IsInt, IsOptional, IsString, Length, Max, Min, ValidateIf } from 'class-validator'

export class CommentPageDto {
    @ValidateIf((_object, value) => value !== undefined)
    @IsInt()
    @Min(1)
    @Max(10000000)
    current?: number

    @ValidateIf((_object, value) => value !== undefined)
    @IsInt()
    @Min(1)
    @Max(50)
    pageSize?: number
}

export class CommentListDto extends CommentPageDto {
    @IsString()
    @Length(1, 191)
    pictureId: string

    @IsOptional()
    @IsString()
    @Length(1, 191)
    commentId?: string
}

export class CreateCommentDto {
    @IsOptional()
    @IsString()
    @Length(1, 64)
    submissionKey?: string

    @IsString()
    @Length(1, 191)
    pictureId: string

    @IsOptional()
    @IsString()
    @Length(1, 191)
    parentId?: string

    @IsString()
    @Length(1, 300, { message: '评论须为 1 到 300 个字' })
    content: string
}

export class CommentIdDto {
    @IsString()
    @Length(1, 191)
    id: string
}
