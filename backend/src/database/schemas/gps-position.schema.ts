import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'gps_positions', timestamps: true })
export class GpsPositionEntity {
  @Prop({ required: true, unique: true, index: true })
  carId: string;

  @Prop({ required: true })
  lat: number;

  @Prop({ required: true })
  lng: number;

  @Prop({ default: 0 })
  speed: number;

  @Prop()
  heading?: number;

  @Prop()
  ignition?: boolean;

  @Prop({ required: true })
  timestamp: string;

  @Prop({ required: true })
  receivedAt: string;
}

export type GpsPositionDocument = GpsPositionEntity & Document;
export const GpsPositionSchema = SchemaFactory.createForClass(GpsPositionEntity);
