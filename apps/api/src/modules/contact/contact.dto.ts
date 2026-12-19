import type { ContactMessageInput } from '@galena-xp/shared';

export class CreateContactMessageDto implements ContactMessageInput {
  name!: string;
  email!: string;
  phone?: string;
  category!: ContactMessageInput['category'];
  subject!: string;
  message!: string;
  website?: string;
  renderedAt?: number;
}
