import { ApiProperty } from '@nestjs/swagger'
import { ResponseVo } from '@shared/common/response.vo'

export class PointsRecordModel {
    @ApiProperty({ description: '记录ID' })
    id: string
    @ApiProperty({ description: '用户ID' })
    userId: string
    @ApiProperty({ description: '类型' })
    type: string
    @ApiProperty({ description: '积分变动数量' })
    amount: number
    @ApiProperty({ description: '描述' })
    description: string
    @ApiProperty({ description: '业务ID' })
    bizId: string
    @ApiProperty({ description: '创建时间' })
    createTime: Date
}

export class PointsRecordPageModel {
    @ApiProperty({ description: '积分记录列表', type: [PointsRecordModel] })
    list: PointsRecordModel[]
    @ApiProperty({ description: '总数' })
    total: number
}

export class PointsRecordPageVo extends ResponseVo<PointsRecordPageModel> {
    @ApiProperty({ description: '积分记录分页', type: PointsRecordPageModel })
    data: PointsRecordPageModel
}
