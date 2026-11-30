import { Body, Controller, Post, Req, UseGuards, ValidationPipe } from '@nestjs/common'
import { PictureService } from '@gallery/picture/picture.service'
import { version } from '@core/config'
import { AiCreateTagDto } from './dto'
import { AuthGuard } from '@identity/auth/auth.guard'
import { ApiOperation, ApiResponse } from '@nestjs/swagger'
import { AiCreateTagVo } from './vo'
import { ResponseService } from '@core/response/response.service'
import { PointsService } from '@identity/points/points.service'
import type { Request } from 'express'

@Controller({
    path: 'tag',
    version
})
export class TagController {
    constructor(
        private readonly pictureService: PictureService,
        private readonly response: ResponseService,
        private readonly pointsService: PointsService
    ) {}

    @Post('ai-create')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: 'AI生成标签' })
    @ApiResponse({ type: AiCreateTagVo })
    async aiCreateTag(@Body(new ValidationPipe()) aiCreateTagDto: AiCreateTagDto, @Req() req: Request) {
        const user = req.session.user
        const res = await this.pointsService.withPointsDeduction(user.id, 5, user.userRole, () =>
            this.pictureService.suggestPictureTags(aiCreateTagDto, user)
        )
        return this.response.success(res)
    }
}
