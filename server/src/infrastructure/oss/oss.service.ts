import { Injectable, Logger } from '@nestjs/common'
import OSS = require('ali-oss')
import { isValidUrl } from '@shared/utils'
import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
    BusinessStatus,
    OSS_IMAGE_DOMAIN,
    OSS_PICTURE_PATH,
    OSS_PREVIOUS_IMAGE_DOMAIN,
    OSS_PUBLIC_PICTURE_PATH
} from '@core/config'
import { BusinessException } from '@shared/custom-exception'
import { UploadPictureVoModel } from '@gallery/picture/vo'
import { ConfigService } from '@nestjs/config'
import type { OssConfig } from '@shared/types'

interface ImageInfo {
    ImageWidth: {
        value: number
    }
    ImageHeight: {
        value: number
    }
    Format: {
        value: string
    }
    FileSize: {
        value: string
    }
}
interface PaletteInfo {
    RGB: string
}

@Injectable()
export class OssService {
    private readonly ossClient: OSS

    constructor(private readonly configService: ConfigService) {
        const config = this.configService.get<OssConfig>('oss')
        this.ossClient = new OSS({
            region: config.region,
            accessKeyId: config.accessKeyId,
            accessKeySecret: config.accessKeySecret,
            bucket: config.bucket,
            secure: !!config.secure
        })
    }

    private generateAutoFilename() {
        return `Inke_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`
    }

    async uploadFile(filename: string, fileBuffer: Buffer, prefix: string = OSS_PUBLIC_PICTURE_PATH) {
        try {
            let ext = ''
            const isUrl = isValidUrl(filename)
            if (isUrl) {
                const response = await fetch(filename)
                const arrayBuffer = await response.arrayBuffer()
                fileBuffer = Buffer.from(arrayBuffer)
                // Get content type from response headers
                const contentType = response.headers.get('content-type')
                if (contentType) {
                    const extension = contentType.split('/')[1]?.split(';')[0]
                    if (['jpeg', 'jpg', 'png', 'webp'].includes(extension)) {
                        ext = `.${extension}`
                    } else {
                        throw new BusinessException('不支持的图片格式', BusinessStatus.OPERATION_ERROR.code)
                    }
                }
            } else {
                ext = extname(filename)
                try {
                    filename = Buffer.from(filename, 'latin1').toString('utf8')
                } catch (error) {
                    throw new BusinessException('文件名包含非法字符', BusinessStatus.OPERATION_ERROR.code)
                }
            }

            const autoFilename = this.generateAutoFilename()

            // 生成唯一的文件名
            const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`
            const uploadFileName = `${OSS_PICTURE_PATH}/${prefix}/${uniqueId}${ext}`

            // 上传原始图片
            const result = await this.ossClient.put(uploadFileName, fileBuffer, {
                headers: {
                    'Content-Disposition': `attachment;filename*=UTF-8''${isUrl ? uploadFileName.split('/').pop() : uploadFileName}`
                }
            })

            // 生成缩略图
            const thumbnailOptions = {
                process: 'image/auto-orient,1/resize,p_80/quality,q_80/format,webp',
                responseType: 'arraybuffer'
            }
            const compressedImage = await this.ossClient.get(uploadFileName, thumbnailOptions)

            // 获取图片主色调
            const paletteOptions = {
                process: 'image/average-hue'
            }
            const paletteImage = await this.ossClient.get(uploadFileName, paletteOptions)
            const paletteImageInfo = JSON.parse(paletteImage.content.toString()) as PaletteInfo
            const rgb = paletteImageInfo.RGB

            // 上传缩略图
            const thumbFileName = `${uploadFileName.replace(ext, '')}-thumb.webp`
            const thumbResult = await this.ossClient.put(thumbFileName, compressedImage.content, {
                headers: {
                    'Content-Type': 'image/webp'
                }
            })

            // 获取图片信息
            const imageInfo = await this.ossClient.get(uploadFileName, { process: 'image/info' })
            const info = JSON.parse(imageInfo.content.toString()) as ImageInfo

            // 计算图片比例并格式化URL
            const picScale = Number((info.ImageWidth.value / info.ImageHeight.value).toFixed(2))
            const url = result.url.replace(OSS_PREVIOUS_IMAGE_DOMAIN, OSS_IMAGE_DOMAIN)
            const thumbUrl = thumbResult.url.replace(OSS_PREVIOUS_IMAGE_DOMAIN, OSS_IMAGE_DOMAIN)
            return {
                url,
                picScale,
                format: info.Format.value,
                fileSize: BigInt(info.FileSize.value),
                width: info.ImageWidth.value,
                height: info.ImageHeight.value,
                filename: autoFilename,
                thumbnailUrl: thumbUrl,
                color: rgb
            } as UploadPictureVoModel
        } catch (error) {
            console.log(error)
            throw new BusinessException(BusinessStatus.OPERATION_ERROR.message, BusinessStatus.OPERATION_ERROR.code)
        }
    }

    async uploadSpaceCover(image: Buffer) {
        const key = `${OSS_PICTURE_PATH}/space-cover/${randomUUID()}.webp`
        const result = await this.ossClient.put(key, image, {
            headers: { 'Content-Type': 'image/webp' }
        })
        return result.url.replace(OSS_PREVIOUS_IMAGE_DOMAIN, OSS_IMAGE_DOMAIN)
    }

    async discardUploads(files: UploadPictureVoModel[]) {
        await this.discardImages(files.flatMap(file => [file.url, file.thumbnailUrl]).filter(Boolean))
    }

    async discardImages(urls: string[]) {
        const keys = [...new Set(urls.map(url => this.getOssPathFromUrl(url)))]
        if (!keys.length) return
        try {
            await this.ossClient.deleteMulti(keys)
        } catch (error) {
            Logger.warn(`清理未入库的上传文件失败: ${keys.join(', ')}`, OssService.name)
        }
    }

    async getTaggingImage(url: string): Promise<string> {
        const source = new URL(url)
        const key = this.getOssPathFromUrl(url)
        const bucketHost = new URL(this.ossClient.generateObjectUrl(key)).hostname
        const galleryHosts = [OSS_IMAGE_DOMAIN, OSS_PREVIOUS_IMAGE_DOMAIN, bucketHost]
        if (!galleryHosts.includes(source.hostname) || !key.startsWith(OSS_PICTURE_PATH + '/')) {
            return url
        }
        const preview = await this.ossClient.get(key, {
            process: 'image/auto-orient,1/resize,m_lfit,w_1280,h_1280,limit_1/format,jpg'
        })
        return 'data:image/jpeg;base64,' + preview.content.toString('base64')
    }

    getOssClient(): OSS {
        return this.ossClient
    }

    getOssPathFromUrl(url: string): string {
        try {
            const urlObj = new URL(url)
            return urlObj.pathname.substring(1)
        } catch (error) {
            throw new Error('Invalid OSS URL')
        }
    }
}
