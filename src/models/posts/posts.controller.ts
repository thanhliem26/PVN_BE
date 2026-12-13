import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { OptionalAuth } from '../auth/optional-auth.decorator';
import { PostsService } from './posts.service';
import { CommentsService } from './comments.service';
import { LikesService } from './likes.service';
import {
  commentsQuerySchema,
  createCommentSchema,
  createPostSchema,
  feedQuerySchema,
} from './posts.schemas';
import type {
  CommentsQueryInput,
  CreateCommentInput,
  CreatePostInput,
  FeedQueryInput,
} from './posts.schemas';

@Controller('posts')
export class PostsController {
  constructor(
    private readonly posts: PostsService,
    private readonly comments: CommentsService,
    private readonly likes: LikesService,
  ) {}

  @Post()
  create(
    @CurrentUser('id') userId: string,
    @Body({ schema: createPostSchema }) body: CreatePostInput,
  ) {
    return this.posts.create(userId, body.content);
  }

  @Get()
  feed(
    @CurrentUser('id') userId: string,
    @Query({ schema: feedQuerySchema }) query: FeedQueryInput,
  ) {
    return this.posts.feed(userId, query);
  }

  // Xem bài viết KHÔNG bắt buộc đăng nhập (giống Facebook: link bài viết xem
  // được công khai) — nhưng vẫn nhận biết đã đăng nhập hay chưa để tính đúng
  // likedByMe nếu có.
  @OptionalAuth()
  @Get(':id')
  findOne(
    @CurrentUser('id') userId: string | undefined,
    @Param('id') id: string,
  ) {
    return this.posts.findOne(userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.posts.remove(userId, id);
  }

  @Post(':id/comments')
  createComment(
    @CurrentUser('id') userId: string,
    @Param('id') postId: string,
    @Body({ schema: createCommentSchema }) body: CreateCommentInput,
  ) {
    return this.comments.create(postId, userId, body.content);
  }

  // Xem bình luận cũng công khai giống xem bài viết ở trên.
  @OptionalAuth()
  @Get(':id/comments')
  listComments(
    @Param('id') postId: string,
    @Query({ schema: commentsQuerySchema }) query: CommentsQueryInput,
  ) {
    return this.comments.list(postId, query);
  }

  @Delete(':id/comments/:commentId')
  @HttpCode(204)
  removeComment(
    @CurrentUser('id') userId: string,
    @Param('id') postId: string,
    @Param('commentId') commentId: string,
  ) {
    return this.comments.remove(userId, postId, commentId);
  }

  @Post(':id/like')
  @HttpCode(204)
  like(@CurrentUser('id') userId: string, @Param('id') postId: string) {
    return this.likes.like(postId, userId);
  }

  @Delete(':id/like')
  @HttpCode(204)
  unlike(@CurrentUser('id') userId: string, @Param('id') postId: string) {
    return this.likes.unlike(postId, userId);
  }
}
