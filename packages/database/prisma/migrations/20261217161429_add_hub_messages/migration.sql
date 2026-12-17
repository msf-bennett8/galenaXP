-- CreateEnum
CREATE TYPE "HubConversationKind" AS ENUM ('DIRECT', 'GROUP');

-- CreateEnum
CREATE TYPE "HubConversationMemberRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "HubMessageKind" AS ENUM ('TEXT', 'SYSTEM');

-- CreateTable
CREATE TABLE "hub_conversations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "kind" "HubConversationKind" NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastMessageAt" TIMESTAMP(3),

    CONSTRAINT "hub_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_conversation_members" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "HubConversationMemberRole" NOT NULL DEFAULT 'MEMBER',
    "lastReadAt" TIMESTAMP(3),
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_conversation_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_messages" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "kind" "HubMessageKind" NOT NULL DEFAULT 'TEXT',
    "body" TEXT NOT NULL,
    "replyToId" TEXT,
    "editedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_message_reactions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_message_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hub_conversations_tenantId_kind_idx" ON "hub_conversations"("tenantId", "kind");

-- CreateIndex
CREATE INDEX "hub_conversations_tenantId_lastMessageAt_idx" ON "hub_conversations"("tenantId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "hub_conversations_tenantId_createdById_idx" ON "hub_conversations"("tenantId", "createdById");

-- CreateIndex
CREATE INDEX "hub_conversation_members_tenantId_userId_idx" ON "hub_conversation_members"("tenantId", "userId");

-- CreateIndex
CREATE INDEX "hub_conversation_members_conversationId_idx" ON "hub_conversation_members"("conversationId");

-- CreateIndex
CREATE UNIQUE INDEX "hub_conversation_members_conversationId_userId_key" ON "hub_conversation_members"("conversationId", "userId");

-- CreateIndex
CREATE INDEX "hub_messages_tenantId_conversationId_createdAt_idx" ON "hub_messages"("tenantId", "conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "hub_messages_tenantId_senderId_idx" ON "hub_messages"("tenantId", "senderId");

-- CreateIndex
CREATE INDEX "hub_messages_tenantId_replyToId_idx" ON "hub_messages"("tenantId", "replyToId");

-- CreateIndex
CREATE INDEX "hub_message_reactions_messageId_idx" ON "hub_message_reactions"("messageId");

-- CreateIndex
CREATE UNIQUE INDEX "hub_message_reactions_messageId_userId_emoji_key" ON "hub_message_reactions"("messageId", "userId", "emoji");

-- AddForeignKey
ALTER TABLE "hub_conversations" ADD CONSTRAINT "hub_conversations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hub_conversation_members" ADD CONSTRAINT "hub_conversation_members_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "hub_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hub_conversation_members" ADD CONSTRAINT "hub_conversation_members_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hub_messages" ADD CONSTRAINT "hub_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "hub_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hub_messages" ADD CONSTRAINT "hub_messages_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "hub_messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hub_messages" ADD CONSTRAINT "hub_messages_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hub_message_reactions" ADD CONSTRAINT "hub_message_reactions_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "hub_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hub_message_reactions" ADD CONSTRAINT "hub_message_reactions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
