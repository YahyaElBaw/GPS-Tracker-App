import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'gps_cars', timestamps: true })
export class GpsCarEntity {
  @Prop({ required: true, unique: true, index: true })
  rentalCarId: string;

  @Prop({ required: true, index: true })
  plate: string;

  @Prop({ default: '' })
  brand: string;

  @Prop({ default: '' })
  model: string;

  @Prop({ default: 2024 })
  year: number;

  @Prop({ default: 'White' })
  color: string;

  @Prop({ default: '', index: true })
  trackerId: string;

  @Prop({ default: '' })
  gpsImei: string;

  @Prop({ default: '' })
  gpsProvider: string;

  @Prop({ default: 'available' })
  statusRental: string;

  @Prop({ default: false })
  disabled: boolean;

  @Prop({ default: 0 })
  mileage: number;

  @Prop()
  currentRenterUserId?: string;

  @Prop({ default: () => new Date() })
  syncedAt: Date;
}

export type GpsCarDocument = GpsCarEntity & Document;
export const GpsCarSchema = SchemaFactory.createForClass(GpsCarEntity);
