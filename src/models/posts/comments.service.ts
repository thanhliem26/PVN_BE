import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import { PostsService, authorSelect } from './posts.service';
import type { CommentsQueryInput } from './posts.schemas';

type CommentWithAuthor = {
  id: string;
  content: string;
  createdAt: Date;
  user: { id: string; name: string; avatarUrl: string | null };
};

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posts: PostsService,
  ) {}

  async create(postId: string, userId: string, content: string) {
    if (!(await this.posts.exists(postId))) {
      throw new NotFoundException('Post not found');
    }
    const comment = await this.prisma.comment.create({
      data: { postId, userId, content },
      include: { user: { select: authorSelect } },
    });
    await this.posts.adjustCommentCount(postId, 1);
    return this.toResponse(comment);
  }

  async list(postId: string, query: CommentsQueryInput) {
    const comments = await this.prisma.comment.findMany({
      where: { postId },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: 'asc' },
      include: { user: { select: authorSelect } },
    });

    const hasMore = comments.length > query.limit;
    const items = hasMore ? comments.slice(0, query.limit) : comments;

    return {
      items: items.map((c) => this.toResponse(c)),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  async remove(
    userId: string,
    postId: string,
    commentId: string,
  ): Promise<void> {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      select: { userId: true, postId: true },
    });
    if (!comment || comment.postId !== postId) {
      throw new NotFoundException('Comment not found');
    }
    if (comment.userId !== userId) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.prisma.comment.delete({ where: { id: commentId } });
    await this.posts.adjustCommentCount(postId, -1);
  }

  private toResponse(comment: CommentWithAuthor) {
    return {
      id: comment.id,
      content: comment.content,
      createdAt: comment.createdAt,
      author: comment.user,
    };
  }
}
