import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'cars', timestamps: true })
export class RentalCarEntity {
  @Prop()
  matricule: string;

  @Prop()
  brand: string;

  @Prop()
  model: string;

  @Prop()
  color: string;

  @Prop()
  departureDate?: Date;

  @Prop({ default: false })
  disabled: boolean;

  @Prop({ default: '' })
  gpsImei: string;

  @Prop({ default: '' })
  gpsProvider: string;

  @Prop({ default: 0 })
  mileage: number;

  @Prop({ default: true })
  isAvailable: boolean;
}

export type RentalCarDocument = RentalCarEntity & Document;
export const RentalCarSchema = SchemaFactory.createForClass(RentalCarEntity);
