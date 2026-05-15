export const POINTS_REGISTER_BONUS_KEY = (userId: string) => `points:register_bonus:${userId}`
export const POINTS_DAILY_SIGN_IN_KEY = (userId: string, date: string) => `points:daily_sign_in:${userId}:${date}`
export const POINTS_REGISTER_BONUS_AMOUNT = 10
export const POINTS_DAILY_SIGN_IN_AMOUNT = 5
export const POINTS_AI_DEDUCTION_AMOUNT = 5
export const POINTS_STREAK_7_AMOUNT = 10
export const POINTS_STREAK_30_AMOUNT = 20
