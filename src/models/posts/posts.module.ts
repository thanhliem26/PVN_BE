import { Module } from '@nestjs/common';
import { PostsService } from './posts.service';
import { CommentsService } from './comments.service';
import { LikesService } from './likes.service';
import { PostsController } from './posts.controller';

@Module({
  providers: [PostsService, CommentsService, LikesService],
  controllers: [PostsController],
})
export class PostsModule {}
