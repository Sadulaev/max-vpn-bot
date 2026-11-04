import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { EventPlan } from './event-plan.entity';

@Entity('bot_events')
export class BotEvent {
  @PrimaryGeneratedColumn()
  id!: number;

  /** Внутреннее название ивента (для админки) */
  @Column({ type: 'varchar', length: 255 })
  name!: string;

  /** Только один ивент может быть активен одновременно */
  @Column({ type: 'boolean', default: false })
  isActive: boolean = false;

  /**
   * Текст приветствия / главного меню (/start).
   * Если null — используется дефолтный текст бота.
   */
  @Column({ type: 'text', nullable: true })
  menuText: string | null = null;

  /**
   * Текст страницы выбора тарифов.
   * Если null — используется дефолтный заголовок.
   */
  @Column({ type: 'text', nullable: true })
  plansText: string | null = null;

  @OneToMany(() => EventPlan, (plan) => plan.event, { cascade: true })
  plans!: EventPlan[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
