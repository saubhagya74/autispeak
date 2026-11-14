import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { AuthController } from './auth.controller.js';
import { DeviceGuard } from './device.guard.js';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({ secret: config.jwtSecret, signOptions: { expiresIn: '180d', issuer: 'autispeak' }, verifyOptions: { issuer: 'autispeak' } }),
    }),
  ],
  controllers: [AuthController],
  providers: [DeviceGuard],
  exports: [DeviceGuard, JwtModule],
})
export class AuthModule {}
