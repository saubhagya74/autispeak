import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { DatabaseService, databaseTimestamp } from '../database/database.service.js';

export interface DeviceRequest extends Request {
  deviceId?: string;
}

@Injectable()
export class DeviceGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly database: DatabaseService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<DeviceRequest>();
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new UnauthorizedException('Missing device token');
    let sub: string;
    try {
      ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token));
    } catch {
      throw new UnauthorizedException('Invalid device token');
    }
    const result = await this.database.query<{ id: string }>(
      'UPDATE devices SET last_seen_at = ? WHERE id = ? RETURNING id',
      [databaseTimestamp(), sub],
    );
    if (result.rowCount === 0) throw new UnauthorizedException('Unknown device');
    req.deviceId = sub;
    return true;
  }
}

export const DeviceId = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<DeviceRequest>().deviceId!);
