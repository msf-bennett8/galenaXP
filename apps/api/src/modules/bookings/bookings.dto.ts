import { ApiProperty } from '@nestjs/swagger';

export class CreateBookingBody {
  @ApiProperty({ format: 'uuid' }) playerId!: string;
  @ApiProperty({ format: 'uuid' }) stationId!: string;
  @ApiProperty({ format: 'date-time' }) scheduledStart!: string;
  @ApiProperty({ format: 'date-time' }) scheduledEnd!: string;
}

export class VerifyBookingBody {
  @ApiProperty({ example: '01a23bb7-cf4d-75e9-ad9b-880df965104f' }) uuidV7!: string;
  @ApiProperty({ example: '1c77f0d7ca41bfecf01e71bb85a05266e6f03c1c946122e1a1929aa9bd5a047a' }) hmacSignature!: string;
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
  @ApiProperty() stationId!: string;
  @ApiProperty({ format: 'date-time' }) scheduledStart!: string;
  @ApiProperty({ format: 'date-time' }) scheduledEnd!: string;
  @ApiProperty() status!: string;
  @ApiProperty() uuidV7!: string;
  @ApiProperty() hmacSignature!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) checkedInAt!: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}