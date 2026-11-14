import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import { IsOptional, IsUUID } from 'class-validator';
import { DatabaseService } from '../database/database.service.js';

class RegisterDeviceDto {
  @IsOptional()
  @IsUUID()
  deviceId?: string;
}

/** Anonymous device registration: no names, emails or phone numbers are collected. */
@Controller('auth')
export class AuthController {
  constructor(private readonly jwt: JwtService, private readonly database: DatabaseService) {}

  @Post('device')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async register(@Body() body: RegisterDeviceDto) {
    const deviceId = body.deviceId ?? randomUUID();
    this.database.db.prepare('INSERT OR IGNORE INTO devices (id) VALUES (?)').run(deviceId);
    const token = await this.jwt.signAsync({ sub: deviceId });
    return { token, deviceId };
  }
}
