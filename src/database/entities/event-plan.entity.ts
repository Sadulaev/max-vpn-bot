import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import type { PlanType } from './plan.entity';
import { BotEvent } from './bot-event.entity';

@Entity('event_plans')
@Index(['eventId', 'sortOrder'])
export class EventPlan {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  eventId!: number;

  @ManyToOne(() => BotEvent, (event) => event.plans, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'eventId' })
  event!: BotEvent;

  @Column({ type: 'varchar', length: 50 })
  planType!: PlanType;

  @Column({ type: 'varchar', length: 255 })
  label!: string;

  @Column({ type: 'int' })
  months!: number;

  @Column({ type: 'int' })
  price!: number;

  @Column({ type: 'int', default: 0 })
  dataLimitGB: number = 0;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description: string | null = null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean = true;

  @Column({ type: 'boolean', default: true })
  isMain: boolean = true;

  @Column({ type: 'int', default: 0 })
  sortOrder: number = 0;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
