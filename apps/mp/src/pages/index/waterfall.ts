import type { PictureItem } from '@/api/types'

export interface WaterfallPicture {
    picture: PictureItem
    estimatedHeight: number
}

export type WaterfallColumns = WaterfallPicture[][]

export function appendWaterfallItems(
    pictures: PictureItem[],
    columns: WaterfallColumns,
    columnWidth: number
): WaterfallColumns {
    const nextColumns = columns.map(column => [...column])
    const columnHeights = nextColumns.map(column => column.reduce((height, item) => height + item.estimatedHeight, 0))

    pictures.forEach(picture => {
        const estimatedHeight = estimatePictureHeight(picture, columnWidth)
        const targetColumnIndex = columnHeights.indexOf(Math.min(...columnHeights))

        nextColumns[targetColumnIndex].push({
            picture,
            estimatedHeight
        })
        columnHeights[targetColumnIndex] += estimatedHeight
    })

    return nextColumns
}

export function estimatePictureHeight(picture: PictureItem, columnWidth: number) {
    if (picture.width > 0 && picture.height > 0) {
        return Math.round((picture.height / picture.width) * columnWidth)
    }

    return columnWidth
}
