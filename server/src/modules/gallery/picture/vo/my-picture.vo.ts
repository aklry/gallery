import { ApiProperty } from '@nestjs/swagger'
import { ResponseVo } from '@shared/common/response.vo'
import { ShowPictureModelVo } from './show-picture.vo'

export class MyPictureModelVo extends ShowPictureModelVo {
    @ApiProperty({ description: '用户id', required: true })
    userId: string

    @ApiProperty({ description: '空间id', required: false })
    spaceId: string | null

    @ApiProperty({ description: '创建时间', required: true })
    createTime: string

    @ApiProperty({ description: '编辑时间', required: true })
    editTime: string

    @ApiProperty({ description: '审核状态', required: true })
    reviewStatus: number

    @ApiProperty({ description: '审核时间', required: true })
    reviewTime: string

    @ApiProperty({ description: '审核信息', required: true })
    reviewMessage: string
}

export class MyPictureVoType {
    @ApiProperty({ description: '我的发布图片列表', type: [MyPictureModelVo] })
    list: MyPictureModelVo[]

    @ApiProperty({ description: '总数' })
    total: number
}

export class MyPictureVo extends ResponseVo<MyPictureVoType> {
    @ApiProperty({ description: '我的发布图片分页结果', type: MyPictureVoType })
    data: MyPictureVoType
}
