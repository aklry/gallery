import { Controller, Get, Post, Req, UseGuards, Body } from '@nestjs/common'
import { PointsService } from './points.service'
import { version } from '@core/config'
import { ResponseService } from '@core/response/response.service'
import { AuthGuard } from '@identity/auth/auth.guard'
import { ApiOperation, ApiResponse } from '@nestjs/swagger'
import type { Request } from 'express'
import { PointsBalanceVo, SignInVo, PointsRecordPageVo } from './vo'
import { QueryPointsRecordDto, SignInDto, QuerySignInCalendarDto } from './dto'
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
    @ApiOperation({ summary: '每日签到及补签' })
    async signIn(@Req() req: Request, @Body(new ValidationPipe()) dto: SignInDto) {
        const user = req.session.user
        const result = await this.pointsService.signIn(user.id, dto.date)
        return this.responseService.success(result)
    }

    @Get('/sign-in/calendar')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '获取签到日历' })
    async getSignCalendar(@Req() req: Request, @Req() queryReq: Request) {
        // Query parameters
        const user = req.session.user
        const query = queryReq.query as any
        const dto = new QuerySignInCalendarDto()
        dto.year = query.year
        dto.month = query.month
        const result = await this.pointsService.getSignCalendar(user.id, dto.year, dto.month)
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
