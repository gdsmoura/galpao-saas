import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { FastifyRequest } from 'fastify';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { WhatsappService } from './whatsapp.service';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('whatsapp')
export class WhatsappController {
  constructor(
    private whatsapp: WhatsappService,
    private config: ConfigService,
  ) {}

  // ── WEBHOOK GET — verificação do Meta ────────────────────────────

  @Get('webhook')
  verifyWebhook(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ): string {
    const expected = this.config.getOrThrow<string>('WHATSAPP_WEBHOOK_VERIFY_TOKEN');
    if (mode === 'subscribe' && token === expected) return challenge;
    throw new UnauthorizedException('Webhook verification failed');
  }

  // ── WEBHOOK POST — receber eventos ───────────────────────────────

  @Post('webhook')
  @HttpCode(200)
  async receiveWebhook(
    @Req() req: FastifyRequest & { rawBody?: string },
    @Body() payload: unknown,
    @Headers('x-hub-signature-256') signature: string,
  ): Promise<{ status: string }> {
    const raw = req.rawBody ?? JSON.stringify(payload);
    this.verifyHmac(raw, signature);
    void this.whatsapp.enqueueWebhook(raw, payload);
    return { status: 'ok' };
  }

  // ── ENVIO MANUAL ─────────────────────────────────────────────────

  @Post('conversations/:conversationId/send')
  @UseGuards(JwtAuthGuard)
  send(
    @Param('conversationId') conversationId: string,
    @Body() dto: SendMessageDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.whatsapp.sendMessage(
      conversationId,
      dto.text,
      user.companyId,
      user.userId,
    );
  }

  // ── HMAC ─────────────────────────────────────────────────────────

  private verifyHmac(rawBody: string, signature: string): void {
    const secret = this.config.getOrThrow<string>('WHATSAPP_APP_SECRET');
    const digest = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;

    const sigBuf = Buffer.from(signature ?? '');
    const digestBuf = Buffer.from(digest);

    const valid =
      sigBuf.length === digestBuf.length &&
      timingSafeEqual(sigBuf, digestBuf);

    if (!valid) throw new UnauthorizedException('Invalid webhook signature');
  }
}
