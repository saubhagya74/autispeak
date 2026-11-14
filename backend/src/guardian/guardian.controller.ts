import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { randomInt } from 'node:crypto';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService } from '../database/database.service.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

class UpdateDto {
  @IsString() @MinLength(1) @MaxLength(280) text: string;
}

/**
 * Consent-based guardian updates: the user creates a share code, and only messages the user
 * explicitly sends are visible. Updates expire after 7 days; the user can revoke at any time.
 */
@Controller('guardian')
export class GuardianController {
  constructor(private readonly database: DatabaseService) {}

  @Post('link')
  @UseGuards(DeviceGuard)
  link(@DeviceId() deviceId: string) {
    const db = this.database.db;
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      try {
        db.prepare(`INSERT INTO guardian_links (device_id, code) VALUES (?, ?) ON CONFLICT(device_id) DO UPDATE SET code = excluded.code, created_at = datetime('now')`).run(deviceId, code);
        return { code };
      } catch {
        /* code collision - retry */
      }
    }
    throw new BadRequestException('Could not create a code, please try again');
  }

  @Get('link')
  @UseGuards(DeviceGuard)
  getLink(@DeviceId() deviceId: string) {
    const row = this.database.db.prepare('SELECT code FROM guardian_links WHERE device_id = ?').get(deviceId) as { code: string } | undefined;
    return { code: row?.code ?? null };
  }

  @Delete('link')
  @UseGuards(DeviceGuard)
  unlink(@DeviceId() deviceId: string) {
    const db = this.database.db;
    db.transaction(() => {
      db.prepare('DELETE FROM guardian_links WHERE device_id = ?').run(deviceId);
      db.prepare('DELETE FROM guardian_updates WHERE device_id = ?').run(deviceId);
    })();
    return { ok: true };
  }

  @Post('updates')
  @UseGuards(DeviceGuard)
  send(@DeviceId() deviceId: string, @Body() body: UpdateDto) {
    const linked = this.database.db.prepare('SELECT 1 FROM guardian_links WHERE device_id = ?').get(deviceId);
    if (!linked) throw new BadRequestException('Create a guardian code first');
    this.database.db.prepare('INSERT INTO guardian_updates (device_id, text) VALUES (?, ?)').run(deviceId, body.text.trim());
    return { ok: true };
  }

  @Get(':code/updates')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  read(@Param('code') code: string) {
    const clean = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 6) throw new NotFoundException('Code not found');
    const link = this.database.db.prepare('SELECT device_id FROM guardian_links WHERE code = ?').get(clean) as { device_id: string } | undefined;
    if (!link) throw new NotFoundException('Code not found');
    return this.database.db
      .prepare(`SELECT text, created_at AS createdAt FROM guardian_updates WHERE device_id = ? AND created_at >= datetime('now','-7 days') ORDER BY id DESC LIMIT 50`)
      .all(link.device_id);
  }
}
