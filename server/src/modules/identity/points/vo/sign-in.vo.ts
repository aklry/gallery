import { ApiProperty } from '@nestjs/swagger'
import { ResponseVo } from '@shared/common/response.vo'

export class SignInModel {
    @ApiProperty({ description: '获得积分' })
    points: number
    @ApiProperty({ description: '消息' })
    message: string
}

export class SignInVo extends ResponseVo<SignInModel> {
    @ApiProperty({ description: '签到结果', type: SignInModel })
    data: SignInModel
}
