import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './config/prisma/prisma.module';
import { RedisModule } from './config/redis/redis.module';
import { RateLimitModule } from './config/rate-limit/rate-limit.module';
import { UsersModule } from './models/users/users.module';
import { AuthModule } from './models/auth/auth.module';
import { PostsModule } from './models/posts/posts.module';
import { FollowModule } from './models/follow/follow.module';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    UsersModule,
    // AuthModule đứng TRƯỚC RateLimitModule: JwtAuthGuard (trong AuthModule)
    // phải chạy trước ThrottlerGuard để request.user đã có sẵn lúc đếm rate limit.
    AuthModule,
    RateLimitModule,
    PostsModule,
    FollowModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
