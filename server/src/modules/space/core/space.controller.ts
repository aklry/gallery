import {
    Body,
    Controller,
    Get,
    Param,
    Post,
    Query,
    Req,
    UploadedFile,
    UseGuards,
    UseInterceptors
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { SetSpaceCoverDto } from './dto/space-cover.dto'
import { SpaceService } from './space.service'
import { CreateSpaceDto, UpdateSpaceDto, DeleteSpaceDto, EditSpaceDto, QuerySpaceDto } from './dto'
import { type Request } from 'express'
import { ResponseService } from '@core/response/response.service'
import { Roles } from '@identity/role/role.decorator'
import { UserRole } from '@identity/user/enum/user'
import { AuthGuard, RoleGuard } from '@identity/auth/auth.guard'
import { ApiOperation, ApiResponse } from '@nestjs/swagger'
import { AddSpaceVo, UpdateSpaceVo, SpaceLevelVo, EditSpaceVo, DeleteSpaceVo, SpaceVo } from './vo'
import { ValidationPipe } from '@shared/pipe/validation.pipe'
import { version } from '@core/config'
import { SpaceLevelMap } from './enum'

@Controller({
    path: 'space',
    version
})
export class SpaceController {
    constructor(
        private readonly spaceService: SpaceService,
        private readonly responseService: ResponseService
    ) {}
    @Post('/add')
    @ApiResponse({ type: AddSpaceVo })
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '创建空间' })
    async addSpace(@Body(new ValidationPipe()) createSpaceDto: CreateSpaceDto, @Req() req: Request) {
        const result = await this.spaceService.addSpace(createSpaceDto, req)
        return this.responseService.success(result)
    }
    @Post('/update')
    @Roles([UserRole.ADMIN])
    @UseGuards(AuthGuard, RoleGuard)
    @ApiOperation({ summary: '更新空间' })
    @ApiResponse({ type: UpdateSpaceVo })
    async updateSpace(@Body(new ValidationPipe()) updateSpaceDto: UpdateSpaceDto) {
        const result = await this.spaceService.updateSpace(updateSpaceDto)
        return this.responseService.success(result)
    }
    @Post('/delete')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '删除空间' })
    @ApiResponse({ type: DeleteSpaceVo })
    async deleteSpace(@Body(new ValidationPipe()) deleteSpaceDto: DeleteSpaceDto, @Req() req: Request) {
        const result = await this.spaceService.deleteSpace(deleteSpaceDto, req)
        return this.responseService.success(result)
    }
    @Post('/edit')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '编辑空间' })
    @ApiResponse({ type: EditSpaceVo })
    async editSpace(@Body(new ValidationPipe()) editSpaceDto: EditSpaceDto, @Req() req: Request) {
        const result = await this.spaceService.editSpace(editSpaceDto, req)
        return this.responseService.success(result)
    }
    @Get('/list/level')
    @ApiOperation({ summary: '获取空间等级列表' })
    @ApiResponse({ type: SpaceLevelVo })
    async listSpaceLevel() {
        const result = Object.values(SpaceLevelMap).map(item => {
            return {
                value: item.value,
                text: item.text,
                maxCount: item.maxCount,
                maxSize: item.maxSize
            }
        })
        return this.responseService.success(result)
    }
    @Post('/list')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '获取空间列表' })
    @ApiResponse({ type: SpaceVo })
    async listSpace(@Body(new ValidationPipe()) querySpaceDto: QuerySpaceDto, @Req() req: Request) {
        const result = await this.spaceService.getSpaceByPage(querySpaceDto, req.session.user.id)
        return this.responseService.success(result)
    }

    @Post('/:id/cover')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '选择相册照片或恢复自动封面' })
    async setCover(@Param('id') id: string, @Body(new ValidationPipe()) dto: SetSpaceCoverDto, @Req() req: Request) {
        const result = await this.spaceService.setCoverPicture(id, dto.pictureId, req.session.user)
        return this.responseService.success(result)
    }

    @Post('/:id/cover/upload')
    @UseGuards(AuthGuard)
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
    @ApiOperation({ summary: '上传独立空间封面' })
    async uploadCover(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @Req() req: Request) {
        const result = await this.spaceService.uploadCover(id, file, req.session.user)
        return this.responseService.success(result)
    }

    @Get('/get/vo')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '获取空间详情信息' })
    @ApiResponse({ type: SpaceVo })
    async getSpaceVo(@Query('spaceId') spaceId: string, @Req() req: Request) {
        const result = await this.spaceService.getSpaceVoById(spaceId, req)
        return this.responseService.success(result)
    }
}
