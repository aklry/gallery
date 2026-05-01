/*
  Warnings:

  - A unique constraint covering the columns `[wxOpenId]` on the table `user` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[wxUnionId]` on the table `user` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `user` ADD COLUMN `wxOpenId` VARCHAR(128) NULL,
    ADD COLUMN `wxUnionId` VARCHAR(128) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `uk_wxOpenId` ON `user`(`wxOpenId`);

-- CreateIndex
CREATE UNIQUE INDEX `uk_wxUnionId` ON `user`(`wxUnionId`);
