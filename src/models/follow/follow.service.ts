import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { FollowListQueryInput } from './follow.schemas';

const userSelect = {
  id: true,
  name: true,
  avatarUrl: true,
} as const;

@Injectable()
export class FollowService {
  constructor(private readonly prisma: PrismaService) {}

  /** Idempotent: follow lại người đã follow trước đó không báo lỗi, chỉ là no-op. */
  async follow(followerId: string, followingId: string): Promise<void> {
    if (followerId === followingId) {
      throw new BadRequestException('Cannot follow yourself');
    }
    const target = await this.prisma.user.findUnique({
      where: { id: followingId },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('User not found');

    try {
      await this.prisma.follow.create({ data: { followerId, followingId } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return;
      }
      throw error;
    }
  }

  /** Idempotent: unfollow người chưa follow cũng không báo lỗi. */
  async unfollow(followerId: string, followingId: string): Promise<void> {
    await this.prisma.follow.deleteMany({ where: { followerId, followingId } });
  }

  /** Những người đang follow `userId`. */
  async followers(
    currentUserId: string,
    userId: string,
    query: FollowListQueryInput,
  ) {
    const rows = await this.prisma.follow.findMany({
      where: { followingId: userId },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: 'desc' },
      include: { follower: { select: userSelect } },
    });

    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const followedByMe = await this.followedUserIds(
      currentUserId,
      items.map((r) => r.followerId),
    );

    return {
      items: items.map((r) => ({
        ...r.follower,
        followedByMe: followedByMe.has(r.followerId),
      })),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  /** Những người mà `userId` đang follow. */
  async following(
    currentUserId: string,
    userId: string,
    query: FollowListQueryInput,
  ) {
    const rows = await this.prisma.follow.findMany({
      where: { followerId: userId },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: 'desc' },
      include: { following: { select: userSelect } },
    });

    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const followedByMe = await this.followedUserIds(
      currentUserId,
      items.map((r) => r.followingId),
    );

    return {
      items: items.map((r) => ({
        ...r.following,
        followedByMe: followedByMe.has(r.followingId),
      })),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  /** Tránh N+1: lấy 1 lần toàn bộ userId mà currentUserId đang follow, trong tập userIds truyền vào. */
  private async followedUserIds(
    currentUserId: string,
    userIds: string[],
  ): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const follows = await this.prisma.follow.findMany({
      where: { followerId: currentUserId, followingId: { in: userIds } },
      select: { followingId: true },
    });
    return new Set(follows.map((f) => f.followingId));
  }
}
