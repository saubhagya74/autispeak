import { Body, Controller, HttpCode, Post, Res, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { QuotaService } from '../quota/quota.service.js';
import { TtsService } from './tts.service.js';

class TtsDto {
  @IsString()
  @MinLength(1)
  @MaxLength(400)
  text: string;

  @IsIn(['en', 'ne'])
  language: 'en' | 'ne';

  @IsOptional()
  @IsString()
  voice?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(1.5)
  rate?: number;
}

@Controller('tts')
@UseGuards(DeviceGuard)
export class TtsController {
  constructor(private readonly tts: TtsService, private readonly quota: QuotaService) {}

  @Post()
  @HttpCode(200)
  async speak(@DeviceId() deviceId: string, @Body() body: TtsDto, @Res() res: Response) {
    if (!this.tts.enabled) throw new ServiceUnavailableException('Server voice is not configured');
    await this.quota.consume(deviceId, 'tts');
    const audio = await this.tts.synthesize(body.text.trim(), body.language, body.voice, body.rate ?? 1);
    res.set({ 'Content-Type': 'audio/mpeg', 'Content-Length': String(audio.length), 'Cache-Control': 'no-store' });
    res.end(audio);
  }
}
