import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { PostsService } from './posts.service';

@Injectable()
export class LikesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posts: PostsService,
  ) {}

  /** Idempotent: like lại bài đã like trước đó không báo lỗi, chỉ là no-op. */
  async like(postId: string, userId: string): Promise<void> {
    if (!(await this.posts.exists(postId))) {
      throw new NotFoundException('Post not found');
    }
    try {
      await this.prisma.like.create({ data: { postId, userId } });
      await this.posts.adjustLikeCount(postId, 1);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return; // đã like từ trước — không coi là lỗi
      }
      throw error;
    }
  }

  /** Idempotent: unlike bài chưa like cũng không báo lỗi. */
  async unlike(postId: string, userId: string): Promise<void> {
    const deleted = await this.prisma.like.deleteMany({
      where: { postId, userId },
    });
    if (deleted.count > 0) {
      await this.posts.adjustLikeCount(postId, -1);
    }
  }
}
