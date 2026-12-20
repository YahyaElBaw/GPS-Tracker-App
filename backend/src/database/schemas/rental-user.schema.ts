import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'users', timestamps: true })
export class RentalUserEntity {
  @Prop()
  firstName: string;

  @Prop()
  lastName: string;

  @Prop()
  cin: string;

  @Prop()
  email?: string;

  @Prop()
  phone: string;

  @Prop()
  password: string;

  @Prop({ default: 'user' })
  role: string;
}

export type RentalUserDocument = RentalUserEntity & Document;
export const RentalUserSchema = SchemaFactory.createForClass(RentalUserEntity);
