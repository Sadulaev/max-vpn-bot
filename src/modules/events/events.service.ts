import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { BotEvent, EventPlan } from '@database/entities';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { CreateEventPlanDto } from './dto/create-event-plan.dto';
import { UpdateEventPlanDto } from './dto/update-event-plan.dto';

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(BotEvent)
    private readonly eventRepo: Repository<BotEvent>,
    @InjectRepository(EventPlan)
    private readonly planRepo: Repository<EventPlan>,
    private readonly dataSource: DataSource,
  ) {}

  private sortPlans(event: BotEvent): BotEvent {
    if (event.plans?.length) {
      event.plans.sort(
        (a, b) => a.sortOrder - b.sortOrder || a.price - b.price || a.id - b.id,
      );
    }
    return event;
  }

  async findAll(): Promise<BotEvent[]> {
    const events = await this.eventRepo.find({
      relations: ['plans'],
      order: { id: 'DESC' },
    });
    return events.map((e) => this.sortPlans(e));
  }

  async findOne(id: number): Promise<BotEvent> {
    const event = await this.eventRepo.findOne({
      where: { id },
      relations: ['plans'],
    });
    if (!event) throw new NotFoundException(`Ивент ${id} не найден`);
    return this.sortPlans(event);
  }

  /** Активный ивент с тарифами (или null) */
  async findActive(): Promise<BotEvent | null> {
    const event = await this.eventRepo.findOne({
      where: { isActive: true },
      relations: ['plans'],
    });
    return event ? this.sortPlans(event) : null;
  }

  async create(dto: CreateEventDto): Promise<BotEvent> {
    return this.dataSource.transaction(async (manager) => {
      if (dto.isActive) {
        await manager.update(BotEvent, { isActive: true }, { isActive: false });
      }

      const event = manager.create(BotEvent, {
        name: dto.name,
        menuText: dto.menuText ?? null,
        plansText: dto.plansText ?? null,
        isActive: dto.isActive ?? false,
      });
      return manager.save(event);
    });
  }

  async update(id: number, dto: UpdateEventDto): Promise<BotEvent> {
    return this.dataSource.transaction(async (manager) => {
      const event = await manager.findOne(BotEvent, { where: { id } });
      if (!event) throw new NotFoundException(`Ивент ${id} не найден`);

      if (dto.isActive === true) {
        await manager
          .createQueryBuilder()
          .update(BotEvent)
          .set({ isActive: false })
          .where('isActive = true AND id != :id', { id })
          .execute();
      }

      if (dto.name !== undefined) event.name = dto.name;
      if (dto.menuText !== undefined) event.menuText = dto.menuText;
      if (dto.plansText !== undefined) event.plansText = dto.plansText;
      if (dto.isActive !== undefined) event.isActive = dto.isActive;

      await manager.save(event);
      return this.findOne(id);
    });
  }

  async activate(id: number): Promise<BotEvent> {
    return this.dataSource.transaction(async (manager) => {
      const event = await manager.findOne(BotEvent, { where: { id } });
      if (!event) throw new NotFoundException(`Ивент ${id} не найден`);

      await manager.update(BotEvent, { isActive: true }, { isActive: false });
      event.isActive = true;
      await manager.save(event);
      return this.findOne(id);
    });
  }

  async deactivate(id: number): Promise<BotEvent> {
    const event = await this.eventRepo.findOne({ where: { id } });
    if (!event) throw new NotFoundException(`Ивент ${id} не найден`);
    event.isActive = false;
    await this.eventRepo.save(event);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const event = await this.eventRepo.findOne({ where: { id } });
    if (!event) throw new NotFoundException(`Ивент ${id} не найден`);
    await this.eventRepo.remove(event);
  }

  async createPlan(eventId: number, dto: CreateEventPlanDto): Promise<EventPlan> {
    await this.findOne(eventId);
    const plan = this.planRepo.create({
      eventId,
      planType: dto.planType,
      label: dto.label,
      months: dto.months,
      price: dto.price,
      dataLimitGB: dto.dataLimitGB ?? 0,
      description: dto.description ?? null,
      isActive: dto.isActive ?? true,
      isMain: dto.isMain ?? true,
      sortOrder: dto.sortOrder ?? 0,
    });
    return this.planRepo.save(plan);
  }

  async updatePlan(
    eventId: number,
    planId: number,
    dto: UpdateEventPlanDto,
  ): Promise<EventPlan> {
    const plan = await this.planRepo.findOne({ where: { id: planId, eventId } });
    if (!plan) throw new NotFoundException(`Тариф ивента ${planId} не найден`);
    Object.assign(plan, dto);
    return this.planRepo.save(plan);
  }

  async removePlan(eventId: number, planId: number): Promise<void> {
    const plan = await this.planRepo.findOne({ where: { id: planId, eventId } });
    if (!plan) throw new NotFoundException(`Тариф ивента ${planId} не найден`);
    await this.planRepo.remove(plan);
  }

  async findEventPlan(planId: number): Promise<EventPlan> {
    const plan = await this.planRepo.findOne({
      where: { id: planId },
      relations: ['event'],
    });
    if (!plan) throw new NotFoundException(`Тариф ивента ${planId} не найден`);
    if (!plan.event?.isActive) {
      throw new ConflictException('Ивент этого тарифа не активен');
    }
    if (!plan.isActive) {
      throw new NotFoundException(`Тариф ивента ${planId} не найден`);
    }
    return plan;
  }
}
