import { ApiProperty } from '@nestjs/swagger'
import { ResponseVo } from '@shared/common/response.vo'

export class PointsBalanceModel {
    @ApiProperty({ description: '积分余额' })
    balance: number

    @ApiProperty({ description: '今日是否已签到' })
    hasSignedIn: boolean
}

export class PointsBalanceVo extends ResponseVo<PointsBalanceModel> {
    @ApiProperty({ description: '积分余额', type: PointsBalanceModel })
    data: PointsBalanceModel
}
