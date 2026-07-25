type KeyboardInput = {
    type: string
    key?: string
    alt?: boolean
}

export const isHistoryBackShortcut = (input: KeyboardInput) =>
    input.type === 'keyDown' && input.alt === true && (input.key === 'ArrowLeft' || input.key === 'Left')
