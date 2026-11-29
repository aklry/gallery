export interface EditBatchProps {
    spaceId: string
    pictureList: API.ShowPictureModelVo[]
    onOk: (params: API.EditPictureByBatchDto, callback?: () => void) => void
}
