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
import { PUBLIC_PICTURE_MAX_BYTES, PublishPictureDto } from './dto/publish-picture.dto'
import { PictureService } from './picture.service'
import type { Request } from 'express'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiBody, ApiConsumes, ApiOperation, ApiResponse } from '@nestjs/swagger'
import {
    AiExpandCreatePictureVo,
    AiExpandQueryPictureVo,
    DeletePictureVo,
    EditPictureBatchVo,
    GetPictureVo,
    PictureViewVo,
    PictureVo,
    ShowPictureVo,
    RecommendPictureVo,
    MyPictureVo,
    TagCategoryListVo,
    UpdatePictureVo,
    UploadBatchPictureVo,
    UploadPictureVo,
    AiGenerateImageCreateTaskVo,
    AiGenerateImageSuccessVo
} from './vo'
import { ResponseService } from '@core/response/response.service'
import { version } from '@core/config'
import { AuthGuard, RoleGuard } from '@identity/auth/auth.guard'
import { Roles } from '@identity/role/role.decorator'
import { Permission } from '@identity/permission/permission.decorator'
import { UserRole } from '@identity/user/enum/user'
import {
    AiExpandPictureDto,
    CreatePictureViewDto,
    DeleteBatchPictureDto,
    DeletePictureDto,
    EditPictureByBatchDto,
    PartialQueryPictureDto,
    QueryPictureDto,
    RecommendPictureDto,
    RecommendationExposureDto,
    ReviewPictureDto,
    UpdatePictureDto,
    UploadBatchPictureDto,
    UploadPictureDto,
    UploadPictureUrlDto
} from './dto'
import { ValidationPipe } from '@shared/pipe/validation.pipe'
import { SpaceUserPermissionConstant } from '@identity/permission/SpaceUserPermissionConstant'
import { PermissionGuard } from '@identity/permission/permission.guard'
import { AiEditPictureDto, AiGeneratePictureDto } from '@infra/ai/dto'
import { RawResponse } from '@shared/interceptors'
import { AiEditPictureVo } from '@infra/ai/vo'
import { PointsService } from '@identity/points/points.service'

const AI_GENERATE_IMAGE_POINTS = 5
const AI_REFERENCE_IMAGE_GENERATE_POINTS = AI_GENERATE_IMAGE_POINTS * 2

@Controller({
    path: 'picture',
    version
})
export class PictureController {
    constructor(
        private readonly pictureService: PictureService,
        private readonly responseService: ResponseService,
        private readonly pointsService: PointsService
    ) {}

    @Post('/list/page')
    @UseGuards(AuthGuard, RoleGuard)
    @Roles([UserRole.ADMIN])
    @ApiResponse({ type: PictureVo })
    @ApiOperation({ summary: '获取图片列表(管理员)' })
    async getPictureByPage(@Body(new ValidationPipe()) queryPictureDto: QueryPictureDto) {
        const data = await this.pictureService.getPictureByPage(queryPictureDto)
        return this.responseService.success(data)
    }

    @Post('/list/page/vo')
    @ApiResponse({ type: ShowPictureVo })
    @ApiOperation({ summary: '获取图片列表(非管理员)' })
    async getPictureByPageVo(@Body(new ValidationPipe()) queryPictureDto: QueryPictureDto, @Req() req: Request) {
        const data = await this.pictureService.getPictureByPageVo(queryPictureDto, req)
        return this.responseService.success(data)
    }

    @Post('/my/list/page')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: MyPictureVo })
    @ApiOperation({ summary: '获取我的发布图片列表' })
    async getMyPictureByPageVo(@Body(new ValidationPipe()) queryPictureDto: QueryPictureDto, @Req() req: Request) {
        const data = await this.pictureService.getMyPictureByPageVo(queryPictureDto, req)
        return this.responseService.success(data)
    }

    @Post('/recommend')
    @ApiResponse({ type: RecommendPictureVo })
    @ApiOperation({ summary: '首页推荐图片' })
    async recommendPictures(@Body(new ValidationPipe()) recommendPictureDto: RecommendPictureDto, @Req() req: Request) {
        const data = await this.pictureService.recommendPictures(recommendPictureDto, req)
        return this.responseService.success(data)
    }

    @Post('/recommend/exposures')
    async recordRecommendationExposures(
        @Body(new ValidationPipe()) body: RecommendationExposureDto,
        @Req() req: Request
    ) {
        await this.pictureService.recordRecommendationExposures(body, req)
        return this.responseService.success(null)
    }

    @Get('/list/color')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: ShowPictureVo })
    @ApiOperation({ summary: '根据颜色值获取相似图片' })
    async getPictureByColor(@Query('spaceId') spaceId: string, @Query('color') color: string, @Req() req: Request) {
        const data = await this.pictureService.getPictureByColor(spaceId, color, req)
        return this.responseService.success({
            list: data,
            total: data.length
        })
    }

    @Get('/get/:id')
    @Roles([UserRole.ADMIN])
    @UseGuards(AuthGuard, RoleGuard)
    @ApiResponse({ type: GetPictureVo })
    @ApiOperation({ summary: '根据id获取图片(管理员)' })
    async getById(@Param('id') id: string) {
        const result = await this.pictureService.getById(id)
        return this.responseService.success(result)
    }

    @Get('/get/vo/:id')
    @ApiResponse({ type: GetPictureVo })
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '根据id获取图片(非管理员)' })
    async getByIdVo(@Param('id') id: string, @Req() req: Request) {
        const result = await this.pictureService.getByIdVo(id, req)
        return this.responseService.success(result)
    }

    @Post('/view/record')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: PictureViewVo })
    @ApiOperation({ summary: '记录图片浏览' })
    async recordPictureView(
        @Body(new ValidationPipe()) createPictureViewDto: CreatePictureViewDto,
        @Req() req: Request
    ) {
        const recorded = await this.pictureService.recordPictureView(createPictureViewDto, req)
        return this.responseService.success(recorded, recorded ? '记录浏览成功' : '浏览已记录')
    }

    @Post('/delete')
    @ApiResponse({ type: DeletePictureVo })
    @Permission(SpaceUserPermissionConstant.PICTURE_DELETE)
    @UseGuards(AuthGuard, PermissionGuard)
    @ApiOperation({ summary: '删除图片(管理员)' })
    async deletePicture(@Body(new ValidationPipe()) deletePictureDto: DeletePictureDto, @Req() req: Request) {
        const data = await this.pictureService.delete(deletePictureDto, req)
        return this.responseService.success(data)
    }
    @Post('/delete/batch')
    @ApiResponse({ type: DeletePictureVo })
    @Permission(SpaceUserPermissionConstant.PICTURE_DELETE)
    @UseGuards(AuthGuard, PermissionGuard)
    @ApiOperation({ summary: '删除图片(管理员)' })
    async deletePictureByIds(
        @Body(new ValidationPipe()) deleteBatchPictureDto: DeleteBatchPictureDto,
        @Req() req: Request
    ) {
        const data = await this.pictureService.deletePictureByIds(deleteBatchPictureDto, req)
        return this.responseService.success(data)
    }

    @Post('/publish')
    @UseGuards(AuthGuard)
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: PUBLIC_PICTURE_MAX_BYTES } }))
    @ApiConsumes('multipart/form-data')
    @ApiOperation({ summary: '投稿图片至公开图库' })
    @ApiResponse({ type: UploadPictureVo })
    @ApiBody({
        schema: {
            type: 'object',
            required: ['file', 'submissionKey', 'name', 'category'],
            properties: {
                file: { type: 'string', format: 'binary' },
                submissionKey: { type: 'string' },
                name: { type: 'string' },
                category: { type: 'string' },
                introduction: { type: 'string' },
                tags: { type: 'string', description: '用逗号分隔的标签' }
            }
        }
    })
    async publishPicture(
        @UploadedFile() file: Express.Multer.File,
        @Body(new ValidationPipe()) dto: PublishPictureDto,
        @Req() req: Request
    ) {
        const result = await this.pictureService.uploadFile(file, req, undefined, dto)
        return this.responseService.success(result)
    }

    @Post('/upload')
    @Permission(SpaceUserPermissionConstant.PICTURE_UPLOAD)
    @UseGuards(AuthGuard, PermissionGuard)
    @UseInterceptors(FileInterceptor('file'))
    @ApiConsumes('multipart/form-data')
    @ApiResponse({ type: UploadPictureVo })
    @ApiOperation({ summary: '上传图片' })
    @ApiBody({
        description: '上传图片',
        schema: {
            type: 'object',
            properties: {
                file: { type: 'file', format: 'binary' },
                submissionKey: { type: 'string' },
                id: { type: 'string' },
                spaceId: { type: 'string' }
            }
        }
    })
    async uploadFile(
        @UploadedFile() file: Express.Multer.File,
        @Req() req: Request,
        @Body(new ValidationPipe()) uploadPictureDto?: UploadPictureDto
    ) {
        const data = await this.pictureService.uploadFile(file, req, uploadPictureDto)
        return this.responseService.success(data)
    }

    @Post('/upload/url')
    @Permission(SpaceUserPermissionConstant.PICTURE_UPLOAD)
    @UseGuards(AuthGuard, PermissionGuard)
    @ApiResponse({ type: UploadPictureVo })
    @ApiOperation({ summary: '上传图片(url)' })
    async uploadFileByUrl(@Req() req: Request, @Body(new ValidationPipe()) uploadPictureUrlDto?: UploadPictureUrlDto) {
        const data = await this.pictureService.uploadFile(uploadPictureUrlDto.url, req, uploadPictureUrlDto)
        return this.responseService.success(data)
    }

    @Post('/update')
    @UseGuards(RoleGuard)
    @Roles([UserRole.ADMIN])
    @ApiResponse({ type: UpdatePictureVo })
    @ApiOperation({ summary: '更新图片(管理员)' })
    async updatePicture(@Body(new ValidationPipe()) updatePictureDto: UpdatePictureDto, @Req() req: Request) {
        const data = await this.pictureService.update(updatePictureDto, req)
        return this.responseService.success(data)
    }

    @Post('/edit')
    @Permission(SpaceUserPermissionConstant.PICTURE_EDIT)
    @UseGuards(AuthGuard, PermissionGuard)
    @ApiResponse({ type: UpdatePictureVo })
    @ApiOperation({ summary: '更新图片(非管理员)' })
    async editPicture(@Body(new ValidationPipe()) updatePictureDto: UpdatePictureDto, @Req() req: Request) {
        const data = await this.pictureService.edit(updatePictureDto, req)
        return this.responseService.success(data)
    }

    @Get('/tag_category')
    @ApiResponse({ type: TagCategoryListVo })
    @ApiOperation({ summary: '获取图片标签和分类' })
    async listPictureTagCategory(
        @Req() req: Request,
        @Query('spaceId') spaceId?: string,
        @Query('search') search?: string
    ) {
        const pictureTags = await this.pictureService.getPictureTags(req, spaceId, search)
        const category = ['模板', '电商', '表情包', '素材', '海报']
        return this.responseService.success({ tagList: pictureTags, categoryList: category })
    }

    @Post('/upload/batch')
    @UseGuards(RoleGuard)
    @Roles([UserRole.ADMIN])
    @ApiResponse({ type: UploadBatchPictureVo })
    @ApiOperation({ summary: '批量上传图片(管理员)' })
    async uploadBatch(@Body(new ValidationPipe()) uploadBatchPictureDto: UploadBatchPictureDto, @Req() req: Request) {
        const { count, list, spaceId } = await this.pictureService.uploadBatch(uploadBatchPictureDto, req)
        await this.pictureService.setPicture(list, spaceId, req)
        return this.responseService.success(count)
    }

    @Post('/review')
    @UseGuards(RoleGuard)
    @Roles([UserRole.ADMIN])
    @ApiOperation({ summary: '审核图片(管理员)' })
    async reviewPicture(@Body(new ValidationPipe()) reviewPictureDto: ReviewPictureDto, @Req() req: Request) {
        const data = await this.pictureService.reviewPicture(reviewPictureDto, req)
        return this.responseService.success(data)
    }

    @Post('/query')
    @ApiResponse({ type: ShowPictureVo })
    @ApiOperation({ summary: '首页查询图片' })
    @ApiBody({
        description: '首页查询图片',
        schema: {
            type: 'object',
            properties: {
                current: { type: 'string' },
                pageSize: { type: 'string' },
                searchText: { type: 'string' },
                category: { type: 'string' },
                tags: {
                    type: 'array',
                    items: { type: 'string' }
                }
            }
        }
    })
    async queryPicture(@Body(new ValidationPipe()) queryPictureDto: PartialQueryPictureDto) {
        const result = await this.pictureService.queryPictureUser(queryPictureDto)
        return this.responseService.success(result)
    }

    @Post('/edit/batch')
    @ApiResponse({ type: EditPictureBatchVo })
    @Permission(SpaceUserPermissionConstant.PICTURE_EDIT)
    @UseGuards(AuthGuard, PermissionGuard)
    @ApiOperation({ summary: '批量编辑图片' })
    async editPictureByBatch(@Body() editPictureByBatchDto: EditPictureByBatchDto, @Req() req: Request) {
        const result = await this.pictureService.editPictureBatch(editPictureByBatchDto, req)
        return this.responseService.success(result)
    }

    @Post('/ai/expand/create_task')
    @ApiResponse({ type: AiExpandCreatePictureVo })
    @ApiOperation({ summary: '创建扩图任务' })
    @Permission(SpaceUserPermissionConstant.PICTURE_EDIT)
    @UseGuards(AuthGuard, PermissionGuard)
    async createAiExpandPictureTask(
        @Body(new ValidationPipe()) aiExpandPictureDto: AiExpandPictureDto,
        @Req() req: Request
    ) {
        const result = await this.pointsService.withPointsDeduction(
            req.session.user.id,
            5,
            req.session.user.userRole,
            () => this.pictureService.createAiExpandPictureTask(aiExpandPictureDto, req)
        )
        return this.responseService.success(result)
    }

    @Get('/ai/expand/get_task')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: AiExpandQueryPictureVo })
    @ApiOperation({ summary: '获取扩图任务' })
    async getAiExpandPictureTask(@Query('taskId') taskId: string) {
        const result = await this.pictureService.getAiExpandPictureTask(taskId)
        return this.responseService.success(result)
    }

    @Post('/ai/generate/image_task')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: AiGenerateImageCreateTaskVo })
    @ApiOperation({ summary: '获取生成图片的任务' })
    @ApiBody({
        description: '获取生成图片的任务',
        schema: {
            type: 'object',
            properties: {
                text: { type: 'string' }
            }
        }
    })
    async getGenerateImageTask(
        @Body(new ValidationPipe()) aiGeneratePictureDto: AiGeneratePictureDto,
        @Req() req: Request
    ) {
        const result = await this.pointsService.withPointsDeduction(
            req.session.user.id,
            AI_GENERATE_IMAGE_POINTS,
            req.session.user.userRole,
            () => this.pictureService.getGenerateImageTask(aiGeneratePictureDto)
        )
        return this.responseService.success(result)
    }

    @Post('/ai/generate/image_task/reference')
    @UseGuards(AuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    @ApiConsumes('multipart/form-data')
    @ApiResponse({ type: AiGenerateImageCreateTaskVo })
    @ApiOperation({ summary: '获取图片的提示词' })
    @ApiBody({
        description: '根据参考图生成图片任务',
        schema: {
            type: 'object',
            properties: {
                file: { type: 'file', format: 'binary' },
                prompt: { type: 'string' }
            }
        }
    })
    async getGenerateImageTaskByReference(
        @UploadedFile() file: Express.Multer.File,
        @Body('prompt') prompt: string,
        @Req() req: Request
    ) {
        const result = await this.pointsService.withPointsDeduction(
            req.session.user.id,
            AI_REFERENCE_IMAGE_GENERATE_POINTS,
            req.session.user.userRole,
            () => this.pictureService.getGenerateImageTaskByReferenceImage(file, prompt)
        )
        return this.responseService.success(result)
    }

    @Get('/ai/generate/image/:taskId')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: AiGenerateImageSuccessVo })
    @ApiOperation({ summary: '生成图片' })
    async generateImage(@Param('taskId') taskId: string) {
        const result = await this.pictureService.genGenerateImage(taskId)
        return this.responseService.success(result)
    }
    @Get('/:picId')
    @ApiOperation({ summary: '获取图片' })
    @RawResponse()
    getPicture(@Param('picId') picId: string) {
        return this.pictureService.getById(picId, false)
    }

    @Post('/ai/edit/image')
    @Permission(SpaceUserPermissionConstant.PICTURE_EDIT)
    @UseGuards(AuthGuard, PermissionGuard)
    @ApiResponse({ type: AiEditPictureVo })
    @ApiOperation({ summary: 'ai编辑图片' })
    async aiEditPicture(@Body(new ValidationPipe()) aiEditPictureDto: AiEditPictureDto, @Req() req: Request) {
        const result = await this.pointsService.withPointsDeduction(
            req.session.user.id,
            5,
            req.session.user.userRole,
            () => this.pictureService.aiEditPicture(aiEditPictureDto, req)
        )
        return this.responseService.success(result)
    }
}
