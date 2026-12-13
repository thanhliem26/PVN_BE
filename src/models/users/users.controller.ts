import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** Profile công khai của 1 user bất kỳ — chỉ trả field an toàn, không trả email/bio nhạy cảm. */
  @Get(':id')
  async findOne(
    @CurrentUser('id') currentUserId: string,
    @Param('id') id: string,
  ) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    const followedByMe = await this.users.isFollowedBy(currentUserId, id);
    return {
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      followedByMe,
    };
  }
}
