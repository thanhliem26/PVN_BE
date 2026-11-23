import { Controller, Get } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { AppService } from './app.service';
import type { User } from './generated/prisma/client';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('me')
  getMe(@CurrentUser() user: User): User {
    return user;
  }
}
