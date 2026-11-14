import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService } from '../database/database.service.js';

export const DEFAULT_PROFILE = {
  style: 'simple',
  language: 'en',
  speechRate: 1,
  voice: 'en-US-AvaNeural',
  displayMode: 'speak',
  textScale: 1,
  theme: 'calmLight',
  reduceMotion: true,
  aiEnabled: true,
};

class ProfileDto {
  @IsOptional() @IsIn(['short', 'simple', 'detailed']) style?: string;
  @IsOptional() @IsIn(['en', 'ne']) language?: string;
  @IsOptional() @IsNumber() @Min(0.5) @Max(1.5) speechRate?: number;
  @IsOptional() @IsString() @MaxLength(60) voice?: string;
  @IsOptional() @IsIn(['speak', 'show']) displayMode?: string;
  @IsOptional() @IsNumber() @Min(0.8) @Max(2) textScale?: number;
  @IsOptional() @IsIn(['calmLight', 'calmDark', 'highContrast', 'calm-light', 'calm-dark', 'high-contrast']) theme?: string;
  @IsOptional() @IsBoolean() reduceMotion?: boolean;
  @IsOptional() @IsBoolean() aiEnabled?: boolean;
}

/** Communication profile (preferences only - no personal details). */
@Controller('profile')
@UseGuards(DeviceGuard)
export class ProfileController {
  constructor(private readonly database: DatabaseService) {}

  private read(deviceId: string) {
    const row = this.database.db.prepare('SELECT data FROM profiles WHERE device_id = ?').get(deviceId) as { data: string } | undefined;
    return { ...DEFAULT_PROFILE, ...(row ? JSON.parse(row.data) : {}) };
  }

  @Get()
  get(@DeviceId() deviceId: string) {
    return this.read(deviceId);
  }

  @Put()
  update(@DeviceId() deviceId: string, @Body() body: ProfileDto) {
    const next = { ...this.read(deviceId), ...Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)) };
    this.database.db
      .prepare(`INSERT INTO profiles (device_id, data) VALUES (?, ?) ON CONFLICT(device_id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`)
      .run(deviceId, JSON.stringify(next));
    return next;
  }
}
