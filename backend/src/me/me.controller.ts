import { Controller, Delete, UseGuards } from '@nestjs/common';
import { DeviceGuard, DeviceId } from '../auth/device.guard.js';
import { DatabaseService } from '../database/database.service.js';

@Controller('me')
@UseGuards(DeviceGuard)
export class MeController {
  constructor(private readonly database: DatabaseService) {}

  /** Right to erasure: deletes the device and everything linked to it (FK cascade). */
  @Delete()
  remove(@DeviceId() deviceId: string) {
    const db = this.database.db;
    db.transaction(() => {
      db.prepare('DELETE FROM usage WHERE scope = ?').run(deviceId);
      db.prepare('DELETE FROM devices WHERE id = ?').run(deviceId);
    })();
    return { ok: true };
  }
}
