import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { MessagesService } from './messages.service.js';
import type { Language, Style } from './message.types.js';

const sanitize = (v: unknown) => (Array.isArray(v) ? v.map((s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : s)) : v);

class GenerateMessageDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(40, { each: true })
  @Transform(({ value }) => sanitize(value))
  selections: string[];

  @IsIn(['short', 'simple', 'detailed'])
  style: Style;

  @IsIn(['en', 'ne'])
  language: Language;
}

@Controller('messages')
@UseGuards(DeviceGuard)
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Post('generate')
  @HttpCode(200)
  generate(@DeviceId() deviceId: string, @Body() body: GenerateMessageDto) {
    return this.messages.generate(deviceId, body.selections, body.style, body.language);
  }
}
