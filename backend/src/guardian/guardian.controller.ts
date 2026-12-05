import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { randomInt } from 'node:crypto';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService, databaseTimestamp } from '../database/database.service.js';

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
  async link(@DeviceId() deviceId: string) {
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      try {
        await this.database.query(
          `INSERT INTO guardian_links (device_id, code, created_at) VALUES (?, ?, ?)
           ON CONFLICT(device_id) DO UPDATE SET code = excluded.code, created_at = excluded.created_at`,
          [deviceId, code, databaseTimestamp()],
        );
        return { code };
      } catch (error) {
        const code = (error as { code?: string }).code;
        const message = error instanceof Error ? error.message : '';
        if (code !== '23505' && !message.includes('UNIQUE constraint failed: guardian_links.code')) throw error;
      }
    }
    throw new BadRequestException('Could not create a code, please try again');
  }

  @Get('link')
  @UseGuards(DeviceGuard)
  async getLink(@DeviceId() deviceId: string) {
    const row = (await this.database.query<{ code: string }>('SELECT code FROM guardian_links WHERE device_id = ?', [deviceId])).rows[0];
    return { code: row?.code ?? null };
  }

  @Delete('link')
  @UseGuards(DeviceGuard)
  async unlink(@DeviceId() deviceId: string) {
    await this.database.transaction(async (db) => {
      await db.query('DELETE FROM guardian_links WHERE device_id = ?', [deviceId]);
      await db.query('DELETE FROM guardian_updates WHERE device_id = ?', [deviceId]);
    });
    return { ok: true };
  }

  @Post('updates')
  @UseGuards(DeviceGuard)
  async send(@DeviceId() deviceId: string, @Body() body: UpdateDto) {
    const linked = (await this.database.query('SELECT 1 FROM guardian_links WHERE device_id = ?', [deviceId])).rows[0];
    if (!linked) throw new BadRequestException('Create a guardian code first');
    await this.database.query('INSERT INTO guardian_updates (device_id, text, created_at) VALUES (?, ?, ?)', [deviceId, body.text.trim(), databaseTimestamp()]);
    return { ok: true };
  }

  @Get(':code/updates')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async read(@Param('code') code: string) {
    const clean = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 6) throw new NotFoundException('Code not found');
    const link = (await this.database.query<{ device_id: string }>('SELECT device_id FROM guardian_links WHERE code = ?', [clean])).rows[0];
    if (!link) throw new NotFoundException('Code not found');
    const cutoff = databaseTimestamp(new Date(Date.now() - 7 * 24 * 60 * 60_000));
    return (
      await this.database.query(
        'SELECT text, created_at AS "createdAt" FROM guardian_updates WHERE device_id = ? AND created_at >= ? ORDER BY id DESC LIMIT 50',
        [link.device_id, cutoff],
      )
    ).rows;
  }
}
