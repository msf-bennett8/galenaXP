/** Plain shape of a contact-form submission. Runtime validation is done in
 *  ContactService via contactMessageSchema (Zod) — this class exists only as
 *  a documentation type and for any future @Body() typing. */
export class CreateContactMessageDto {
  name!: string;
  email!: string;
  phone?: string;
  category!: string;
  subject!: string;
  message!: string;
  website?: string;
  renderedAt?: number;
}
