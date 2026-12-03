import { Body, Controller, Post, Req, UseGuards, UsePipes } from '@nestjs/common'
import type { Request } from 'express'
import { version } from '@core/config'
import { ResponseService } from '@core/response/response.service'
import { ValidationPipe } from '@shared/pipe/validation.pipe'
import { AuthGuard, RoleGuard } from '@identity/auth/auth.guard'
import { Roles } from '@identity/role/role.decorator'
import { UserRole } from '@identity/user/enum/user'
import { CommentIdDto, CommentListDto, CommentPageDto, CreateCommentDto } from './picture-comment.dto'
import { PictureCommentService } from './picture-comment.service'

@Controller({ path: 'picture-comment', version })
@UsePipes(new ValidationPipe())
export class PictureCommentController {
    constructor(
        private readonly comments: PictureCommentService,
        private readonly response: ResponseService
    ) {}

    @Post('list')
    async list(@Body() body: CommentListDto) {
        return this.response.success(await this.comments.list(body))
    }

    @Post('create')
    @UseGuards(AuthGuard)
    async create(@Body() body: CreateCommentDto, @Req() req: Request) {
        return this.response.success(await this.comments.create(body, req.session.user.id))
    }

    @Post('delete')
    @UseGuards(AuthGuard)
    async remove(@Body() body: CommentIdDto, @Req() req: Request) {
        return this.response.success(await this.comments.remove(body.id, req.session.user.id))
    }

    @Post('report')
    @UseGuards(AuthGuard)
    async report(@Body() body: CommentIdDto, @Req() req: Request) {
        return this.response.success(await this.comments.report(body.id, req.session.user.id))
    }

    @Post('admin/reports')
    @Roles([UserRole.ADMIN])
    @UseGuards(AuthGuard, RoleGuard)
    async reports(@Body() body: CommentPageDto) {
        return this.response.success(await this.comments.reports(body))
    }

    @Post('admin/hide')
    @Roles([UserRole.ADMIN])
    @UseGuards(AuthGuard, RoleGuard)
    async hide(@Body() body: CommentIdDto) {
        return this.response.success(await this.comments.hide(body.id))
    }
}
