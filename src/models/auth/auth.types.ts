import { User } from '../../generated/prisma/client';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}
