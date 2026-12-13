import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.service';
import { Prisma, User } from '../../generated/prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async createWithCredentials(
    email: string,
    name: string,
    passwordHash: string,
  ): Promise<User> {
    try {
      return await this.prisma.user.create({
        data: {
          email,
          name,
          accounts: {
            create: {
              provider: 'credentials',
              providerAccountId: email,
              passwordHash,
            },
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async findCredentialsByEmail(
    email: string,
  ): Promise<{ user: User; passwordHash: string } | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { accounts: { where: { provider: 'credentials' } } },
    });
    const passwordHash = user?.accounts[0]?.passwordHash;
    if (!user || !passwordHash) return null;
    const { accounts: _accounts, ...userWithoutAccounts } = user;
    return { user: userWithoutAccounts, passwordHash };
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async updatePasswordHash(userId: string, passwordHash: string) {
    await this.prisma.account.updateMany({
      where: { userId, provider: 'credentials' },
      data: { passwordHash },
    });
  }

  /** currentUserId có đang follow targetUserId không — dùng để hiển thị nút Follow/Unfollow. */
  async isFollowedBy(
    currentUserId: string,
    targetUserId: string,
  ): Promise<boolean> {
    if (currentUserId === targetUserId) return false;
    const row = await this.prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: currentUserId,
          followingId: targetUserId,
        },
      },
      select: { id: true },
    });
    return !!row;
  }
}
