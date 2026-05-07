import { Controller, Get, Post, Req, UseGuards, Query, Body } from '@nestjs/common'
import { PointsService } from './points.service'
import { version } from '@core/config'
import { ResponseService } from '@core/response/response.service'
import { AuthGuard } from '@identity/auth/auth.guard'
import { ApiOperation, ApiResponse } from '@nestjs/swagger'
import { Request } from 'express'
import { PointsBalanceVo, SignInVo, PointsRecordPageVo } from './vo'
import { QueryPointsRecordDto } from './dto'
import { ValidationPipe } from '@shared/pipe/validation.pipe'

@Controller({
    path: 'points',
    version
})
export class PointsController {
    constructor(
        private readonly pointsService: PointsService,
        private readonly responseService: ResponseService
    ) {}

    @Post('/sign-in')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: SignInVo })
    @ApiOperation({ summary: '每日签到' })
    async signIn(@Req() req: Request) {
        const user = req.session.user
        const result = await this.pointsService.signIn(user.id)
        return this.responseService.success(result)
    }

    @Get('/balance')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: PointsBalanceVo })
    @ApiOperation({ summary: '获取积分余额' })
    async getBalance(@Req() req: Request) {
        const user = req.session.user
        const result = await this.pointsService.getBalance(user.id, user.userRole)
        return this.responseService.success(result)
    }

    @Post('/records')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: PointsRecordPageVo })
    @ApiOperation({ summary: '获取积分记录' })
    async getRecords(@Req() req: Request, @Body(new ValidationPipe()) dto: QueryPointsRecordDto) {
        const user = req.session.user
        const result = await this.pointsService.getRecords(user.id, dto)
        return this.responseService.success(result)
    }
}
