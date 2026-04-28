import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';

const GRAPH_URL = 'https://graph.facebook.com/v19.0';

@Injectable()
export class WhatsappClientService {
  private readonly logger = new Logger(WhatsappClientService.name);

  async sendText(
    phoneNumberId: string,
    accessToken: string,
    to: string,
    text: string,
  ): Promise<{ messageId: string }> {
    const res = await fetch(`${GRAPH_URL}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { preview_url: false, body: text },
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      this.logger.error('WhatsApp send failed', err);
      throw new InternalServerErrorException('Falha ao enviar mensagem via WhatsApp');
    }

    const data = await res.json();
    return { messageId: data.messages?.[0]?.id };
  }
}
