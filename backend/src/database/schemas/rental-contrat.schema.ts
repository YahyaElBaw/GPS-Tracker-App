import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ collection: 'contrats', timestamps: true })
export class RentalContratEntity {
  @Prop({ type: Types.ObjectId })
  car: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  client: Types.ObjectId;

  @Prop()
  status: string;

  @Prop()
  startDate: Date;

  @Prop()
  endDate: Date;
}

export type RentalContratDocument = RentalContratEntity & Document;
export const RentalContratSchema = SchemaFactory.createForClass(RentalContratEntity);
