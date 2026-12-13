import { Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { FollowService } from './follow.service';
import { followListQuerySchema } from './follow.schemas';
import type { FollowListQueryInput } from './follow.schemas';

@Controller('users')
export class FollowController {
  constructor(private readonly followService: FollowService) {}

  @Post(':id/follow')
  @HttpCode(204)
  follow(@CurrentUser('id') userId: string, @Param('id') targetId: string) {
    return this.followService.follow(userId, targetId);
  }

  @Delete(':id/follow')
  @HttpCode(204)
  unfollow(@CurrentUser('id') userId: string, @Param('id') targetId: string) {
    return this.followService.unfollow(userId, targetId);
  }

  @Get(':id/followers')
  followers(
    @CurrentUser('id') currentUserId: string,
    @Param('id') userId: string,
    @Query({ schema: followListQuerySchema }) query: FollowListQueryInput,
  ) {
    return this.followService.followers(currentUserId, userId, query);
  }

  @Get(':id/following')
  following(
    @CurrentUser('id') currentUserId: string,
    @Param('id') userId: string,
    @Query({ schema: followListQuerySchema }) query: FollowListQueryInput,
  ) {
    return this.followService.following(currentUserId, userId, query);
  }
}
