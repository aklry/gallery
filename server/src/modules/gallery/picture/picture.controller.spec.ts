import type { Request } from 'express'
import { PictureController } from './picture.controller'

describe('PictureController', () => {
    const createController = () => {
        const pictureService = {
            getGenerateImageTaskByReferenceImage: jest.fn().mockResolvedValue({
                output: {
                    task_id: 'task-id',
                    task_status: 'PENDING'
                }
            })
        }
        const responseService = {
            success: jest.fn(data => ({ code: 1, data }))
        }
        const pointsService = {
            withPointsDeduction: jest.fn(async (_userId, _amount, _userRole, fn) => fn())
        }
        const controller = new PictureController(pictureService as any, responseService as any, pointsService as any)

        return { controller, pictureService, responseService, pointsService }
    }

    describe('getGenerateImageTaskByReference', () => {
        it('deducts points for both prompt extraction and image generation', async () => {
            const { controller, pointsService } = createController()
            const file = {
                originalname: 'reference.png',
                mimetype: 'image/png',
                buffer: Buffer.from('reference-image')
            } as Express.Multer.File
            const req = {
                session: {
                    user: {
                        id: 'user-id',
                        userRole: 'user'
                    }
                }
            } as Request

            await controller.getGenerateImageTaskByReference(file, 'keep the composition', req)

            expect(pointsService.withPointsDeduction).toHaveBeenCalledWith('user-id', 10, 'user', expect.any(Function))
        })
    })
})
