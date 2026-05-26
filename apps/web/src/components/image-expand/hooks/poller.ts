type IntervalApi = {
    setInterval: typeof setInterval
    clearInterval: typeof clearInterval
}

export const createIntervalPoller = (
    callback: () => Promise<void> | void,
    intervalMs: number = 3000,
    intervalApi: IntervalApi = {
        setInterval,
        clearInterval
    }
) => {
    let timer: ReturnType<typeof setInterval> | null = null

    const clear = () => {
        if (timer !== null) {
            intervalApi.clearInterval(timer)
            timer = null
        }
    }

    return {
        start() {
            clear()
            timer = intervalApi.setInterval(() => {
                void callback()
            }, intervalMs)
        },
        clear,
        isRunning() {
            return timer !== null
        }
    }
}
