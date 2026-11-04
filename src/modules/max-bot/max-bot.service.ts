import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MaxApiService } from '@modules/max-api';
import type { MaxUpdate, MaxBotStartedUpdate, MaxMessageCreatedUpdate, MaxMessageCallbackUpdate } from '@modules/max-api';
import { BotPagesService } from '@modules/bot-pages';
import { PlansService } from '@modules/plans';
import { PaymentsService } from '@modules/payments';
import { FreekassaService } from '@modules/payments';
import { SubscriptionsService } from '@modules/subscriptions';
import { BotTokensService } from '@modules/bot-tokens';
import { EventsService } from '@modules/events';

/** Хранит реферер для нового пользователя до момента покупки */
const pendingReferrals = new Map<string, string>(); // userId → referrerId

@Injectable()
export class MaxBotService implements OnModuleInit {
  private readonly logger = new Logger(MaxBotService.name);

  constructor(
    private readonly maxApi: MaxApiService,
    private readonly pages: BotPagesService,
    private readonly plansService: PlansService,
    private readonly paymentsService: PaymentsService,
    private readonly freekassaService: FreekassaService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly configService: ConfigService,
    private readonly botTokens: BotTokensService,
    private readonly eventsService: EventsService,
  ) {}

  async onModuleInit() {
    try {
      await this.botTokens.registerWebhook();
    } catch (err) {
      this.logger.error(
        `MAX webhook registration threw: ${(err as Error)?.message ?? err} — continuing startup`,
      );
    }
  }

  // ─── Dispatcher ───

  async handleUpdate(update: MaxUpdate): Promise<void> {
    try {
      switch (update.update_type) {
        case 'bot_started':
          await this.onBotStarted(update as MaxBotStartedUpdate);
          break;
        case 'message_created':
          await this.onMessageCreated(update as MaxMessageCreatedUpdate);
          break;
        case 'message_callback':
          await this.onMessageCallback(update as MaxMessageCallbackUpdate);
          break;
        default:
          this.logger.debug(`Unhandled update_type: ${update.update_type}`);
      }
    } catch (err: unknown) {
      this.logger.error(`Error handling update ${update.update_type}: ${(err as Error)?.message}`);
    }
  }

  // ─── bot_started ───

  private async onBotStarted(update: MaxBotStartedUpdate): Promise<void> {
    const userId = update.user.user_id;
    const userName = update.user.name;

    // Разбираем deep-link payload (формат: "ref_12345")
    if (update.payload?.startsWith('ref_')) {
      const referrerId = update.payload.slice(4);
      if (referrerId && referrerId !== String(userId)) {
        pendingReferrals.set(String(userId), referrerId);
        this.logger.log(`User ${userId} started via referral from ${referrerId}`);
      }
    }

    const body = await this.pages.buildMainMenu(userId, userName);
    await this.maxApi.sendMessage(userId, body);
  }

  // ─── message_created ───

  private async onMessageCreated(update: MaxMessageCreatedUpdate): Promise<void> {
    const msg = update.message;
    // Только личные сообщения боту
    if (!msg.sender) return;

    const userId = msg.sender.user_id;
    const text = (msg.body?.text ?? '').trim();

    if (text === '/start' || text === 'start' || text === 'Начать') {
      const body = await this.pages.buildMainMenu(userId, msg.sender.name);
      await this.maxApi.sendMessage(userId, body);
      return;
    }

    // Любое другое сообщение → главное меню
    const body = await this.pages.buildMainMenu(userId, msg.sender.name);
    await this.maxApi.sendMessage(userId, body);
  }

  // ─── message_callback ───

  private async onMessageCallback(update: MaxMessageCallbackUpdate): Promise<void> {
    const { callback } = update;
    const userId = callback.user.user_id;
    const payload = callback.payload ?? '';

    // Сразу подтверждаем нажатие (callback_id может отсутствовать у некоторых типов кнопок)
    if (callback.callback_id) {
      await this.maxApi.answerCallback(callback.callback_id);
    }

    if (payload === 'main_menu') {
      await this.showMainMenu(userId, callback.user.name);
      return;
    }

    if (payload === 'buy_sub') {
      await this.showPlans(userId);
      return;
    }

    if (payload.startsWith('plan:')) {
      const planId = parseInt(payload.split(':')[1], 10);
      await this.handlePlanSelected(userId, planId);
      return;
    }

    if (payload.startsWith('event_plan:')) {
      const planId = parseInt(payload.split(':')[1], 10);
      await this.handleEventPlanSelected(userId, planId);
      return;
    }

    if (payload === 'my_sub') {
      await this.showMySubscription(userId);
      return;
    }

    if (payload === 'instruction') {
      await this.showInstruction(userId);
      return;
    }

    if (payload.startsWith('instruction:')) {
      const device = payload.split(':')[1];
      await this.showInstructionDevice(userId, device);
      return;
    }

    if (payload === 'referral') {
      await this.showReferral(userId);
      return;
    }

    if (payload === 'support') {
      await this.showSupport(userId);
      return;
    }

    if (payload === 'privacy_policy') {
      await this.showPrivacyPolicy(userId);
      return;
    }

    if (payload === 'terms_of_service') {
      await this.showTermsOfService(userId);
      return;
    }

    if (payload === 'dl_privacy_pdf') {
      await this.sendPrivacyPdf(userId);
      return;
    }

    if (payload === 'dl_terms_pdf') {
      await this.sendTermsPdf(userId);
      return;
    }

    // Неизвестный payload — возвращаем главное меню
    await this.showMainMenu(userId, callback.user.name);
  }

  // ─── Handlers ───

  private async showMainMenu(userId: number, userName?: string): Promise<void> {
    const body = await this.pages.buildMainMenu(userId, userName);
    await this.maxApi.sendMessage(userId, body);
  }

  private async showPlans(userId: number): Promise<void> {
    const body = await this.pages.buildPlansPage();
    await this.maxApi.sendMessage(userId, body);
  }

  private async showMySubscription(userId: number): Promise<void> {
    const body = await this.pages.buildMySubscriptionPage(userId);
    await this.maxApi.sendMessage(userId, body);
  }

  private async showInstruction(userId: number): Promise<void> {
    const body = await this.pages.buildInstructionPage(userId);
    await this.maxApi.sendMessage(userId, body);
  }

  private async showInstructionDevice(userId: number, device: string): Promise<void> {
    const body = await this.pages.buildInstructionDevicePage(userId, device);
    await this.maxApi.sendMessage(userId, body);
  }

  private async showReferral(userId: number): Promise<void> {
    const body = this.pages.buildReferralPage(userId);
    await this.maxApi.sendMessage(userId, body);
  }

  private async showSupport(userId: number): Promise<void> {
    const body = await this.pages.buildSupportPage();
    await this.maxApi.sendMessage(userId, body);
  }

  private async showPrivacyPolicy(userId: number): Promise<void> {
    const body = this.pages.buildPrivacyPolicyPage();
    await this.maxApi.sendMessage(userId, body);
  }

  private async showTermsOfService(userId: number): Promise<void> {
    const body = this.pages.buildTermsOfServicePage();
    await this.maxApi.sendMessage(userId, body);
  }

  private async sendPrivacyPdf(userId: number): Promise<void> {
    const body = this.pages.buildDocumentLinkPage('privacy');
    await this.maxApi.sendMessage(userId, body);
  }

  private async sendTermsPdf(userId: number): Promise<void> {
    const body = this.pages.buildDocumentLinkPage('terms');
    await this.maxApi.sendMessage(userId, body);
  }

  private async handlePlanSelected(userId: number, planId: number): Promise<void> {
    let plan;
    try {
      plan = await this.plansService.findOne(planId);
    } catch {
      await this.maxApi.sendMessage(userId, {
        text: '❌ Тариф не найден. Попробуйте ещё раз.',
      });
      return;
    }

    await this.createPaymentForPlan(userId, {
      id: plan.id,
      label: plan.label,
      months: plan.months,
      price: plan.price,
      dataLimitGB: plan.dataLimitGB,
      planType: plan.planType,
    });
  }

  private async handleEventPlanSelected(userId: number, planId: number): Promise<void> {
    let plan;
    try {
      plan = await this.eventsService.findEventPlan(planId);
    } catch {
      await this.maxApi.sendMessage(userId, {
        text: '❌ Тариф ивента недоступен. Попробуйте ещё раз.',
      });
      return;
    }

    await this.createPaymentForPlan(userId, {
      id: plan.id,
      label: plan.label,
      months: plan.months,
      price: plan.price,
      dataLimitGB: plan.dataLimitGB,
      planType: plan.planType,
      isEventPlan: true,
    });
  }

  private async createPaymentForPlan(
    userId: number,
    plan: {
      id: number;
      label: string;
      months: number;
      price: number;
      dataLimitGB: number;
      planType: string;
      isEventPlan?: boolean;
    },
  ): Promise<void> {
    const referrerId = pendingReferrals.get(String(userId)) ?? null;
    const days = plan.months * 30;

    try {
      const session = await this.paymentsService.createSession({
        maxId: String(userId),
        period: plan.months,
        amount: plan.price,
        ttlMinutes: 60,
        referrerId: referrerId ?? undefined,
        planMetadata: JSON.stringify({
          planId: plan.id,
          planLabel: plan.label,
          dataLimitGB: plan.dataLimitGB,
          planType: plan.planType,
          days,
          isEventPlan: plan.isEventPlan ?? false,
        }),
      });

      const paymentResult = await this.freekassaService.generatePaymentUrl({
        invId: session.invId,
        amount: plan.price,
        maxId: String(userId),
      });

      await this.paymentsService.setFkOrderId(session.invId, paymentResult.fkOrderId);

      const body = this.pages.buildPaymentPage(plan.label, plan.price, paymentResult.url);
      await this.maxApi.sendMessage(userId, body);
    } catch (err: unknown) {
      this.logger.error(
        `createPaymentForPlan error for userId=${userId}, planId=${plan.id}: ${(err as Error)?.message}`,
      );
      await this.maxApi.sendMessage(userId, {
        text: '❌ Ошибка при создании платежа. Попробуйте позже или обратитесь в поддержку.',
        attachments: [
          {
            type: 'inline_keyboard',
            payload: {
              buttons: [
                [{ type: 'callback', text: '🛟 Поддержка', payload: 'support' }],
                [{ type: 'callback', text: '◀️ Назад', payload: 'buy_sub' }],
              ],
            },
          },
        ],
      });
    }
  }

  // ─── Public API для PaymentNotificationService ───

  async sendPaymentSuccess(
    maxId: string,
    planLabel: string,
    subscriptionUrl: string | null,
    subPageUrl: string | null,
  ): Promise<void> {
    const userId = parseInt(maxId, 10);
    if (isNaN(userId)) return;

    // Удаляем реферала после оплаты
    pendingReferrals.delete(maxId);

    const body = this.pages.buildPaymentSuccessPage(planLabel, subPageUrl, subscriptionUrl);
    await this.maxApi.sendMessage(userId, body);
  }

  async sendKeyGenerationError(maxId: string): Promise<void> {
    const userId = parseInt(maxId, 10);
    if (isNaN(userId)) return;

    const body = this.pages.buildKeyErrorPage();
    await this.maxApi.sendMessage(userId, body);
  }

  async sendReferralBonus(referrerId: string, days: number): Promise<void> {
    const userId = parseInt(referrerId, 10);
    if (isNaN(userId)) return;

    // Пробуем получить subPageUrl реферера
    let subPageUrl: string | null = null;
    try {
      const sub = await this.subscriptionsService.getActiveSubscriptionByMaxId(referrerId);
      if (sub) {
        subPageUrl = await this.subscriptionsService.getSubPageUrl(sub.id);
      }
    } catch {
      subPageUrl = null;
    }

    const body = this.pages.buildReferralBonusNotification(days, subPageUrl ?? undefined);
    await this.maxApi.sendMessage(userId, body);
  }

  getPendingReferral(userId: string): string | null {
    return pendingReferrals.get(userId) ?? null;
  }
}
