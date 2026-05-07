-- CreateTable
CREATE TABLE `user_points` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(256) NOT NULL,
    `balance` INTEGER NOT NULL DEFAULT 0,
    `createTime` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updateTime` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `isDelete` TINYINT NOT NULL DEFAULT 0,

    UNIQUE INDEX `uk_user_points_userId`(`userId`),
    INDEX `idx_user_points_userId`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `points_record` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(256) NOT NULL,
    `type` ENUM('REGISTER_BONUS', 'DAILY_SIGN_IN', 'AI_DEDUCTION') NOT NULL,
    `amount` INTEGER NOT NULL,
    `description` VARCHAR(256) NOT NULL,
    `bizId` VARCHAR(256) NULL,
    `createTime` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `isDelete` TINYINT NOT NULL DEFAULT 0,

    INDEX `idx_points_record_userId_createTime`(`userId`, `createTime`),
    INDEX `idx_points_record_userId_type`(`userId`, `type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
