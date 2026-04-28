import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const USER_SELECT = {
  id: true,
  companyId: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  isActive: true,
  createdAt: true,
  company: {
    select: { id: true, name: true, slug: true },
  },
} as const;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const slugTaken = await this.prisma.company.findUnique({
      where: { slug: dto.companySlug },
    });
    if (slugTaken) throw new BadRequestException('Slug já está em uso');

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: { name: dto.companyName, slug: dto.companySlug },
      });

      return tx.user.create({
        data: {
          companyId: company.id,
          name: dto.name,
          email: dto.email,
          passwordHash,
          role: 'ADMIN',
        },
        select: USER_SELECT,
      });
    });

    return { accessToken: this.signToken(user), user };
  }

  async login(dto: LoginDto) {
    const company = await this.prisma.company.findUnique({
      where: { slug: dto.companySlug },
    });
    if (!company) throw new UnauthorizedException('Credenciais inválidas');

    const user = await this.prisma.user.findUnique({
      where: { email_companyId: { email: dto.email, companyId: company.id } },
      select: { id: true, passwordHash: true, isActive: true },
    });

    if (!user || !user.isActive)
      throw new UnauthorizedException('Credenciais inválidas');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Credenciais inválidas');

    const fullUser = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: USER_SELECT,
    });
    return { accessToken: this.signToken(fullUser), user: fullUser };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: USER_SELECT,
    });
    return user;
  }

  private signToken(user: { id: string; companyId: string; email: string; role: string }) {
    return this.jwt.sign({
      sub: user.id,
      companyId: user.companyId,
      email: user.email,
      role: user.role,
    });
  }
}
