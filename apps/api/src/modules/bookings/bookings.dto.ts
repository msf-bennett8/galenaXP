import { ApiProperty } from '@nestjs/swagger';

export class CreateBookingBody {
  @ApiProperty({ format: 'uuid' }) playerId!: string;
  @ApiProperty({ required: false, format: 'uuid' }) player2Id?: string;
  @ApiProperty({ format: 'uuid' }) stationId!: string;
  @ApiProperty({ format: 'date-time' }) scheduledStart!: string;
  @ApiProperty({ format: 'date-time' }) scheduledEnd!: string;
  @ApiProperty({ required: false, format: 'uuid' }) idempotencyKey?: string;
  @ApiProperty({ required: false, enum: ['standard', 'special'] }) kind?: 'standard' | 'special';
  @ApiProperty({ required: false }) specialNote?: string;
}

export class VerifyBookingBody {
  @ApiProperty({ example: '01a23bb7-cf4d-75e9-ad9b-880df965104f' }) uuidV7!: string;
  @ApiProperty({ example: '1c77f0d7ca41bfecf01e71bb85a05266e6f03c1c946122e1a1929aa9bd5a047a' }) hmacSignature!: string;
}

export class CheckInBookingBody {
  @ApiProperty({ required: false }) uuidV7?: string;
  @ApiProperty({ required: false }) hmacSignature?: string;
}

export class ApproveBookingBody {
  @ApiProperty({ required: false }) reason?: string;
}

export class CancelBookingBody {
  @ApiProperty({ required: false }) reason?: string;
}

export class VerifiedBookingResponse {
  @ApiProperty() bookingId!: string;
  @ApiProperty() playerId!: string;
  @ApiProperty() stationId!: string;
  @ApiProperty({ format: 'date-time' }) scheduledStart!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) ticketIssuedAt!: string;
}

export class BookingResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() playerId!: string;
  @ApiProperty({ nullable: true, type: String }) player2Id?: string | null;
  @ApiProperty() stationId!: string;
  @ApiProperty({ format: 'date-time' }) scheduledStart!: string;
  @ApiProperty({ format: 'date-time' }) scheduledEnd!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ required: false }) kind?: string;
  @ApiProperty({ required: false, nullable: true, type: String }) specialNote?: string | null;
  @ApiProperty({ required: false }) specialStatus?: string;
  @ApiProperty({ required: false, nullable: true, type: String }) specialResponse?: string | null;
  @ApiProperty() uuidV7!: string;
  @ApiProperty() hmacSignature!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) checkedInAt!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class RespondSpecialBody {
  @ApiProperty({ example: 'Approved — please arrive 10 minutes early.' }) response!: string;
}

export class BookingAuditResponse {
  @ApiProperty() id!: string;
  @ApiProperty() action!: string;
  @ApiProperty({ nullable: true, type: String }) fromStatus!: string | null;
  @ApiProperty() toStatus!: string;
  @ApiProperty({ nullable: true, type: String }) actorId!: string | null;
  @ApiProperty({ nullable: true, type: String }) actorRole!: string | null;
  @ApiProperty({ nullable: true, type: String }) reason!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class BookingDetailResponse extends BookingResponse {
  @ApiProperty({ type: [BookingAuditResponse] }) auditLogs!: BookingAuditResponse[];
}

export class BookingListResponse {
  @ApiProperty({ type: [BookingResponse] }) items!: BookingResponse[];
  @ApiProperty() total!: number;
  @ApiProperty() scope!: string;
}

export class ShiftBookingBody {
  @ApiProperty({ example: 15 }) minutes!: number;
  @ApiProperty({ required: false }) reason?: string;
}

export class ShiftUpcomingBody {
  @ApiProperty({ format: 'uuid' }) stationId!: string;
  @ApiProperty({ example: 15 }) minutes!: number;
  @ApiProperty({ required: false }) reason?: string;
}

export class AvailabilityBlockResponse {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['session', 'buffer', 'booking'] }) kind!: 'session' | 'buffer' | 'booking';
  @ApiProperty() stationId!: string;
  @ApiProperty({ nullable: true, type: String }) bookingId!: string | null;
  @ApiProperty({ format: 'date-time' }) start!: string;
  @ApiProperty({ format: 'date-time' }) end!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true, type: String }) playerId!: string | null;
}

export class StationAvailabilityResponse {
  @ApiProperty() stationId!: string;
  @ApiProperty() stationName!: string;
  @ApiProperty({ type: [AvailabilityBlockResponse] }) blocks!: AvailabilityBlockResponse[];
}

export class AvailabilityResponse extends StationAvailabilityResponse {}
