import { Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService, databaseTimestamp } from '../database/database.service.js';

const MAX_PHRASES = 200;

class PhraseDto {
  @IsString() @MinLength(1) @MaxLength(280) text: string;
  @IsIn(['en', 'ne']) language: 'en' | 'ne';
}

/** Phrases the user explicitly chose to save. Nothing is saved automatically. */
@Controller('phrases')
@UseGuards(DeviceGuard)
export class PhrasesController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async list(@DeviceId() deviceId: string) {
    const result = await this.database.query(
      'SELECT id, text, language, created_at AS "createdAt" FROM phrases WHERE device_id = ? ORDER BY created_at DESC',
      [deviceId],
    );
    return result.rows;
  }

  @Post()
  async create(@DeviceId() deviceId: string, @Body() body: PhraseDto) {
    const result = await this.database.transaction(async (db) => {
      if (this.database.isPostgres) await db.query('SELECT pg_advisory_xact_lock(hashtext(?))', [`phrases:${deviceId}`]);
      const { n } = (await db.query<{ n: number | string }>('SELECT COUNT(*) AS n FROM phrases WHERE device_id = ?', [deviceId])).rows[0];
      if (Number(n) >= MAX_PHRASES) throw new BadRequestException(`You can save up to ${MAX_PHRASES} phrases`);
      const id = randomUUID();
      const createdAt = databaseTimestamp();
      return db.query(
        'INSERT INTO phrases (id, device_id, text, language, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id, text, language, created_at AS "createdAt"',
        [id, deviceId, body.text.trim(), body.language, createdAt],
      );
    });
    return result.rows[0];
  }

  @Delete(':id')
  async remove(@DeviceId() deviceId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    const result = await this.database.query('DELETE FROM phrases WHERE id = ? AND device_id = ?', [id, deviceId]);
    if (result.rowCount === 0) throw new NotFoundException();
    return { ok: true };
  }
}
