import {
    CreateUserDto,
    UserRegisterDto,
    UserLoginDto,
    FindUserDto,
    UpdateUserDto,
    EditUserDto,
    UserRegisterByEmailDto,
    UserLoginByEmailDto,
    UserLoginByWechatDto,
    EmailValidateDto,
    UploadAvatarDto,
    UploadAvatarUrlDto
} from './dto'
import {
    Controller,
    Get,
    Post,
    Body,
    Param,
    Req,
    UseGuards,
    Query,
    UseInterceptors,
    UploadedFile
} from '@nestjs/common'
import { UserService } from './user.service'
import { ValidationPipe } from '@shared/pipe/validation.pipe'
import { version } from '@core/config'
import { ResponseService } from '@core/response/response.service'
import {
    UserLoginVo,
    UserRegisterVo,
    UserLogoutVo,
    UserVo,
    UserVoModel,
    UserDeleteVo,
    UserCreateVo,
    UserUpdateVo,
    EmailValidateVo
} from './vo'
import { ApiBody, ApiConsumes, ApiOperation, ApiResponse } from '@nestjs/swagger'
import type { Request } from 'express'
import { AuthGuard, RoleGuard } from '@identity/auth/auth.guard'
import { User } from './entities/user.entity'
import { Roles } from '@identity/role/role.decorator'
import { UserRole } from './enum/user'
import { DeleteRequest } from '@shared/common/delete.dto'
import { FileInterceptor } from '@nestjs/platform-express'
import { UploadAvatarVo } from './vo/upload-avatar.vo'
import { PermissionKit } from '@identity/permission/permission.guard'
import { PointsService } from '@identity/points/points.service'
@Controller({
    path: 'user',
    version
})
export class UserController {
    constructor(
        private readonly userService: UserService,
        private readonly responseService: ResponseService,
        private readonly permissionKit: PermissionKit,
        private readonly pointsService: PointsService
    ) {}

    @Post('/register')
    @ApiResponse({ type: UserRegisterVo })
    @ApiOperation({ summary: '用户注册' })
    async userRegister(@Req() req: Request, @Body(new ValidationPipe()) userRegisterDto: UserRegisterDto) {
        const data = await this.userService.userRegister(req, userRegisterDto)
        this.pointsService.grantRegisterBonus(data).catch(() => {})
        return this.responseService.success(data)
    }

    @Post('/register/email')
    @ApiResponse({ type: UserRegisterVo })
    @ApiOperation({ summary: '用户注册(邮箱)' })
    async userRegisterByEmail(
        @Req() req: Request,
        @Body(new ValidationPipe()) userRegisterByEmailDto: UserRegisterByEmailDto
    ) {
        const data = await this.userService.userRegisterByEmail(req, userRegisterByEmailDto)
        this.pointsService.grantRegisterBonus(data).catch(() => {})
        return this.responseService.success(data)
    }

    @Post('/register/email/code')
    @ApiResponse({ type: EmailValidateVo })
    @ApiOperation({ summary: '发送注册验证码(邮箱)' })
    async userRegisterByEmailCode(@Req() req: Request, @Body(new ValidationPipe()) emailValidateDto: EmailValidateDto) {
        const isSend = await this.userService.sendEmailValidateCode(
            req,
            emailValidateDto.userEmail,
            emailValidateDto.captchaVerifyParam
        )
        return this.responseService.success(isSend)
    }

    @Get('/get/login')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: UserLoginVo })
    @ApiOperation({ summary: '获取登录用户' })
    async getLoginUser(@Req() req: Request) {
        const user = await this.userService.getLoginUser(req)
        return this.responseService.success(user)
    }

    @Post('/login')
    @ApiResponse({ type: UserLoginVo })
    @ApiOperation({ summary: '用户登录' })
    async userLogin(@Req() req: Request, @Body(new ValidationPipe()) userLoginDto: UserLoginDto) {
        const data = await this.userService.userLogin(req, userLoginDto)
        req.session.user = data
        this.permissionKit.setSession(data.id, data)
        this.permissionKit.login(data.id)
        return this.responseService.success(data)
    }

    @Post('/login/email')
    @ApiResponse({ type: UserLoginVo })
    @ApiOperation({ summary: '用户登录(邮箱)' })
    async userLoginByEmail(@Req() req: Request, @Body(new ValidationPipe()) userLoginByEmailDto: UserLoginByEmailDto) {
        const data = await this.userService.userLoginByEmail(req, userLoginByEmailDto)
        req.session.user = data
        this.permissionKit.setSession(data.id, data)
        this.permissionKit.login(data.id)
        return this.responseService.success(data)
    }

    @Post('/login/wechat')
    @ApiResponse({ type: UserLoginVo })
    @ApiOperation({ summary: 'WeChat mini program login' })
    async userLoginByWechat(
        @Req() req: Request,
        @Body(new ValidationPipe()) userLoginByWechatDto: UserLoginByWechatDto
    ) {
        const { user: data, isNewUser } = await this.userService.userLoginByWechat(req, userLoginByWechatDto)
        req.session.user = data
        this.permissionKit.setSession(data.id, data)
        this.permissionKit.login(data.id)
        if (isNewUser) {
            this.pointsService.grantRegisterBonus(data.id).catch(() => {})
        }
        return this.responseService.success(data)
    }

    @Post('/logout')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: UserLogoutVo })
    @ApiOperation({ summary: '退出登录' })
    userLogout(@Req() req: Request) {
        const flag = this.userService.userLogout(req)
        return this.responseService.success(flag)
    }

    @Post('/list/page/vo')
    @Roles([UserRole.ADMIN])
    @UseGuards(RoleGuard)
    @ApiResponse({ type: UserVo })
    @ApiOperation({ summary: '获取用户列表(管理员)' })
    async getUserByPage(@Body(new ValidationPipe()) findUserDto: FindUserDto) {
        const { result, total } = await this.userService.getUserByPage(findUserDto)
        return this.responseService.success({ list: result, total })
    }

    @Post('/add')
    @Roles([UserRole.ADMIN])
    @UseGuards(RoleGuard)
    @ApiResponse({ type: UserCreateVo })
    @ApiOperation({ summary: '添加用户(管理员)' })
    async addUser(@Body(new ValidationPipe()) createUserDto: CreateUserDto) {
        const id = await this.userService.addUser(createUserDto)
        return this.responseService.success(id)
    }

    @Get('/:id')
    @Roles([UserRole.ADMIN])
    @UseGuards(AuthGuard, RoleGuard)
    @ApiResponse({ type: User })
    @ApiOperation({ summary: '根据id获取用户信息(管理员)' })
    async getUserById(@Param('id') id: string) {
        const user = await this.userService.getUserById(id)
        return this.responseService.success(user)
    }

    @Get('/get/vo')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: UserVoModel })
    @ApiOperation({ summary: '根据id获取用户信息(非管理员)' })
    async getUserVoById(@Query('id') id: string) {
        const user = await this.userService.getUserVoById(id)
        return this.responseService.success(user)
    }

    @Post('/delete')
    @Roles([UserRole.ADMIN])
    @UseGuards(AuthGuard, RoleGuard)
    @ApiResponse({ type: UserDeleteVo })
    @ApiOperation({ summary: '删除用户(管理员)' })
    async deleteUser(@Body(new ValidationPipe()) deleteRequest: DeleteRequest) {
        const id = await this.userService.deleteUser(deleteRequest)
        return this.responseService.success(id)
    }

    @Post('/update')
    @Roles([UserRole.ADMIN])
    @UseGuards(AuthGuard, RoleGuard)
    @ApiResponse({ type: UserUpdateVo })
    @ApiOperation({ summary: '更新用户(管理员)' })
    async updateUser(@Body(new ValidationPipe()) updateUserDto: UpdateUserDto) {
        const flag = await this.userService.updateUser(updateUserDto)
        return this.responseService.success(flag)
    }

    @Post('/edit')
    @UseGuards(AuthGuard)
    @ApiResponse({ type: UserUpdateVo })
    @ApiOperation({ summary: '更新用户(非管理员)' })
    async editUser(@Body(new ValidationPipe()) editUserDto: EditUserDto) {
        const flag = await this.userService.editUser(editUserDto)
        return this.responseService.success(flag)
    }

    @Post('/update/avatar')
    @UseGuards(AuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    @ApiConsumes('multipart/form-data')
    @ApiOperation({ summary: '上传头像' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                file: { type: 'file', format: 'binary' }
            }
        }
    })
    @ApiResponse({ type: UploadAvatarVo })
    async uploadUserAvatar(
        @UploadedFile() file: Express.Multer.File,
        @Body(new ValidationPipe()) uploadAvatarDto: UploadAvatarDto
    ) {
        const picture = await this.userService.uploadUserAvatar(file, uploadAvatarDto)
        return this.responseService.success({
            url: picture.url
        })
    }

    @Post('/update/avatar/url')
    @UseGuards(AuthGuard)
    @ApiOperation({ summary: '上传头像(url)' })
    @ApiBody({
        schema: {
            type: 'object',
            required: ['url'],
            properties: {
                url: { type: 'string' },
                prefix: { type: 'string' }
            }
        }
    })
    @ApiResponse({ type: UploadAvatarVo })
    async uploadUserAvatarByUrl(@Body(new ValidationPipe()) uploadAvatarUrlDto: UploadAvatarUrlDto) {
        const picture = await this.userService.uploadUserAvatarByUrl(uploadAvatarUrlDto)
        return this.responseService.success({
            url: picture.url
        })
    }
}
