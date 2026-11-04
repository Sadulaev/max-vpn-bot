import { PartialType } from '@nestjs/swagger';
import { CreateEventPlanDto } from './create-event-plan.dto';

export class UpdateEventPlanDto extends PartialType(CreateEventPlanDto) {}
