import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import type { FeedQueryInput } from './posts.schemas';

export const authorSelect = {
  id: true,
  name: true,
  avatarUrl: true,
} as const;

type PostWithAuthor = {
  id: string;
  content: string | null;
  imageUrl: string | null;
  createdAt: Date;
  likeCount: number;
  commentCount: number;
  user: { id: string; name: string; avatarUrl: string | null };
};

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, content: string) {
    const post = await this.prisma.post.create({
      data: { userId, content },
      include: { user: { select: authorSelect } },
    });
    return this.toResponse(post, new Set());
  }

  async feed(currentUserId: string, query: FeedQueryInput) {
    const posts = await this.prisma.post.findMany({
      take: query.limit + 1, // lấy dư 1 để biết còn trang sau hay không
      ...(query.cursor
        ? { cursor: { id: query.cursor }, skip: 1 }
        : {}),
      orderBy: { createdAt: 'desc' },
      include: { user: { select: authorSelect } },
    });

    const hasMore = posts.length > query.limit;
    const items = hasMore ? posts.slice(0, query.limit) : posts;
    const likedPostIds = await this.likedPostIds(
      currentUserId,
      items.map((p) => p.id),
    );

    return {
      items: items.map((p) => this.toResponse(p, likedPostIds)),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  // currentUserId undefined = khách chưa đăng nhập xem bài public — vẫn trả
  // được nội dung, chỉ likedByMe luôn là false cho khách.
  async findOne(currentUserId: string | undefined, postId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: { user: { select: authorSelect } },
    });
    if (!post) throw new NotFoundException('Post not found');
    const likedPostIds = currentUserId
      ? await this.likedPostIds(currentUserId, [postId])
      : new Set<string>();
    return this.toResponse(post, likedPostIds);
  }

  async remove(userId: string, postId: string): Promise<void> {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { userId: true },
    });
    if (!post) throw new NotFoundException('Post not found');
    if (post.userId !== userId) {
      throw new ForbiddenException('You can only delete your own posts');
    }
    await this.prisma.post.delete({ where: { id: postId } });
  }

  /** Tăng/giảm commentCount — gọi từ CommentsService, atomic ở cấp DB. */
  async adjustCommentCount(postId: string, delta: 1 | -1): Promise<void> {
    await this.prisma.post.update({
      where: { id: postId },
      data: { commentCount: { increment: delta } },
    });
  }

  /** Tăng/giảm likeCount — gọi từ LikesService, atomic ở cấp DB. */
  async adjustLikeCount(postId: string, delta: 1 | -1): Promise<void> {
    await this.prisma.post.update({
      where: { id: postId },
      data: { likeCount: { increment: delta } },
    });
  }

  async exists(postId: string): Promise<boolean> {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    return !!post;
  }

  private async likedPostIds(
    userId: string,
    postIds: string[],
  ): Promise<Set<string>> {
    if (postIds.length === 0) return new Set();
    const likes = await this.prisma.like.findMany({
      where: { userId, postId: { in: postIds } },
      select: { postId: true },
    });
    return new Set(likes.map((l) => l.postId));
  }

  private toResponse(post: PostWithAuthor, likedPostIds: Set<string>) {
    return {
      id: post.id,
      content: post.content,
      imageUrl: post.imageUrl,
      createdAt: post.createdAt,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      likedByMe: likedPostIds.has(post.id),
      author: post.user,
    };
  }
}
