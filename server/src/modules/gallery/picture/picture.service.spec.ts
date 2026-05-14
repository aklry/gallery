import { PictureService } from './picture.service'

describe('PictureService', () => {
    const createService = (overrides?: { ossService?: any; aiService?: any }) => {
        const ossService = overrides?.ossService ?? {
            uploadFile: jest.fn().mockResolvedValue({
                url: 'https://image.example.com/gallery/ai-reference/reference.png'
            })
        }
        const aiService = overrides?.aiService ?? {
            getGenerateImageTaskByReferenceImage: jest.fn().mockResolvedValue({
                output: {
                    task_id: 'task-id',
                    task_status: 'PENDING'
                }
            })
        }

        const service = new PictureService(
            {} as any,
            ossService,
            {} as any,
            {} as any,
            aiService,
            {} as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any
        )

        return { service, ossService, aiService }
    }

    describe('getGenerateImageTaskByReferenceImage', () => {
        it('passes the uploaded image as a data URL so the vision model does not need to download an OSS URL', async () => {
            const { service, ossService, aiService } = createService()
            const file = {
                originalname: 'reference.png',
                mimetype: 'image/png',
                buffer: Buffer.from('reference-image')
            } as Express.Multer.File

            await service.getGenerateImageTaskByReferenceImage(file, 'keep the color palette')

            expect(ossService.uploadFile).not.toHaveBeenCalled()
            expect(aiService.getGenerateImageTaskByReferenceImage).toHaveBeenCalledWith(
                `data:image/png;base64,${Buffer.from('reference-image').toString('base64')}`,
                'keep the color palette'
            )
        })
    })
})
