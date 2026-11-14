import { Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService } from '../database/database.service.js';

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
  list(@DeviceId() deviceId: string) {
    return this.database.db.prepare('SELECT id, text, language, created_at AS createdAt FROM phrases WHERE device_id = ? ORDER BY created_at DESC').all(deviceId);
  }

  @Post()
  create(@DeviceId() deviceId: string, @Body() body: PhraseDto) {
    const { n } = this.database.db.prepare('SELECT COUNT(*) AS n FROM phrases WHERE device_id = ?').get(deviceId) as { n: number };
    if (n >= MAX_PHRASES) throw new BadRequestException(`You can save up to ${MAX_PHRASES} phrases`);
    const id = randomUUID();
    this.database.db.prepare('INSERT INTO phrases (id, device_id, text, language) VALUES (?, ?, ?, ?)').run(id, deviceId, body.text.trim(), body.language);
    return this.database.db.prepare('SELECT id, text, language, created_at AS createdAt FROM phrases WHERE id = ?').get(id);
  }

  @Delete(':id')
  remove(@DeviceId() deviceId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    const r = this.database.db.prepare('DELETE FROM phrases WHERE id = ? AND device_id = ?').run(id, deviceId);
    if (r.changes === 0) throw new NotFoundException();
    return { ok: true };
  }
}
