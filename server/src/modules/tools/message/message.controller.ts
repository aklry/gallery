import { Controller, Get, Post, Body, Query, UseGuards, Req, Sse, MessageEvent } from '@nestjs/common'
import { MessageStatus } from '@prisma/client'
import { MessageService } from './message.service'
import { ApiExcludeEndpoint, ApiOperation, ApiResponse } from '@nestjs/swagger'
import { MessageVo } from './vo/message.vo'
import { ResponseService } from '@core/response/response.service'
import { AuthGuard } from '@identity/auth/auth.guard'
import { ReadMessageDto } from './dto/read-message.dto'
import { ReadMessageVo } from './vo/read-message.vo'
import type { Request } from 'express'
import { ValidationPipe } from '@shared/pipe/validation.pipe'
import { ReadAllMessageVo } from './vo/read-all-message.vo'
import { Observable } from 'rxjs'
import { version } from '@core/config'
import { PageRequestPick } from '@shared/common/page.dto'
@Controller({
    path: 'message',
    version
})
export class MessageController {
    constructor(
        private readonly messageService: MessageService,
        private readonly responseService: ResponseService
    ) {}

    @Get('/new/message')
    @ApiOperation({ summary: '获取最新消息' })
    @ApiResponse({ type: MessageVo })
    @UseGuards(AuthGuard)
    async findAllNewMessage(
        @Req() req: Request,
        @Query(new ValidationPipe()) query: PageRequestPick,
        @Body(new ValidationPipe()) body: PageRequestPick
    ) {
        const pageNum = Number(query.current ?? body?.current ?? 1)
        const pageSizeNum = Number(query.pageSize ?? body?.pageSize ?? 50)
        const { list, total } = await this.messageService.findMessages(req, MessageStatus.UNREAD, pageNum, pageSizeNum)
        return this.responseService.success({
            list,
            total
        })
    }

    @Get('/history/message')
    @ApiOperation({ summary: '获取历史消息' })
    @ApiResponse({ type: MessageVo })
    @UseGuards(AuthGuard)
    async findAllHistoryMessage(
        @Req() req: Request,
        @Query(new ValidationPipe()) query: PageRequestPick,
        @Body(new ValidationPipe()) body: PageRequestPick
    ) {
        const pageNum = Number(query.current ?? body?.current ?? 1)
        const pageSizeNum = Number(query.pageSize ?? body?.pageSize ?? 50)
        const { list, total } = await this.messageService.findMessages(req, MessageStatus.READ, pageNum, pageSizeNum)
        return this.responseService.success({
            list,
            total
        })
    }

    @Post('/read/message')
    @ApiOperation({ summary: '阅读消息' })
    @ApiResponse({ type: ReadMessageVo })
    @UseGuards(AuthGuard)
    async readMessage(@Body(new ValidationPipe()) readMessageDto: ReadMessageDto) {
        const data = await this.messageService.readMessage(readMessageDto)
        return this.responseService.success(data)
    }

    @Post('/read/all/message')
    @ApiOperation({ summary: '全部已读' })
    @ApiResponse({ type: ReadAllMessageVo })
    @UseGuards(AuthGuard)
    async readAllMessage(@Req() req: Request) {
        const data = await this.messageService.readAllMessage(req)
        return this.responseService.success(data)
    }

    @Sse('/stream')
    @UseGuards(AuthGuard)
    @ApiExcludeEndpoint()
    streamMessages(@Req() req: Request): Observable<MessageEvent> {
        return this.messageService.streamMessages(req.session.user.id)
    }
}
