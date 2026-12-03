CREATE TABLE `picture_comment` (
    `id` VARCHAR(191) NOT NULL,
    `pictureId` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,
    `userId` VARCHAR(191) NOT NULL,
    `content` VARCHAR(300) NOT NULL,
    `createTime` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `isDelete` TINYINT NOT NULL DEFAULT 0,
    `hidden` BOOLEAN NOT NULL DEFAULT false,
    `reportCount` INTEGER NOT NULL DEFAULT 0,
    `submissionKey` VARCHAR(64) NULL,
    UNIQUE INDEX `uk_comment_submission`(`pictureId`, `userId`, `submissionKey`),
    INDEX `idx_comment_thread`(`pictureId`, `parentId`, `hidden`, `isDelete`, `createTime`, `id`),
    INDEX `idx_comment_report_count`(`hidden`, `isDelete`, `reportCount`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `picture_comment_report` (
    `commentId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `isDelete` TINYINT NOT NULL DEFAULT 0,
    PRIMARY KEY (`commentId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
