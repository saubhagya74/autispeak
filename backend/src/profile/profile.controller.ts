import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService, databaseTimestamp } from '../database/database.service.js';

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

  private async read(deviceId: string) {
    const row = (await this.database.query<{ data: string }>('SELECT data FROM profiles WHERE device_id = ?', [deviceId])).rows[0];
    return { ...DEFAULT_PROFILE, ...(row ? JSON.parse(row.data) : {}) };
  }

  @Get()
  get(@DeviceId() deviceId: string) {
    return this.read(deviceId);
  }

  @Put()
  async update(@DeviceId() deviceId: string, @Body() body: ProfileDto) {
    const next = { ...(await this.read(deviceId)), ...Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)) };
    await this.database.query(
      `INSERT INTO profiles (device_id, data, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(device_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
      [deviceId, JSON.stringify(next), databaseTimestamp()],
    );
    return next;
  }
}
