import { Controller, Delete, UseGuards } from '@nestjs/common';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService } from '../database/database.service.js';

@Controller('me')
@UseGuards(DeviceGuard)
export class MeController {
  constructor(private readonly database: DatabaseService) {}

  /** Right to erasure: deletes the device and everything linked to it (FK cascade). */
  @Delete()
  async remove(@DeviceId() deviceId: string) {
    await this.database.transaction(async (db) => {
      await db.query('DELETE FROM usage WHERE scope = ?', [deviceId]);
      await db.query('DELETE FROM devices WHERE id = ?', [deviceId]);
    });
    return { ok: true };
  }
}
