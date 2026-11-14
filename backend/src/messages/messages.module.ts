import { Module } from '@nestjs/common';
import { FoundryAgentClient } from './foundry-agent.client.js';
import { MessagesController } from './messages.controller.js';
import { MessagesService } from './messages.service.js';

@Module({ controllers: [MessagesController], providers: [MessagesService, FoundryAgentClient] })
export class MessagesModule {}
