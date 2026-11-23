import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { UsersService } from '../users/users.service';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(email: string, name: string, password: string) {
    const passwordHash = await this.passwordHasher.hash(password);
    return this.users.createWithCredentials(email, name, passwordHash);
  }

  /** The user, or null when the email or the password is wrong. */
  async verify(email: string, password: string) {
    const found = await this.users.findCredentialsByEmail(email);
    // No account: verify() checks a dummy hash, so the timing doesn't reveal which emails exist.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(password),
      );
    }
    return found.user;
  }
}
