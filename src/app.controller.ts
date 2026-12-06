import { Controller, Get, NotFoundException } from '@nestjs/common';
import { Public } from './models/auth/public.decorator';
import { CurrentUser } from './models/auth/current-user.decorator';
import { UsersService } from './models/users/users.service';
import { AppService } from './app.service';
import type { User } from './generated/prisma/client';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly users: UsersService,
  ) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('me')
  async getMe(@CurrentUser('id') userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
