import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Role } from '../../common/roles.enum';

export type GpsUserDocument = HydratedDocument<GpsUserEntity>;

@Schema({ collection: 'gps_users', timestamps: true })
export class GpsUserEntity {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ required: true, enum: [Role.ADMIN, Role.AGENT, Role.CUSTOMER], default: Role.AGENT })
  role: Role;

  @Prop({ type: [String], default: [] })
  assignedCarIds: string[];

  @Prop({ type: String, default: undefined })
  activeRentedCarId?: string;

  @Prop({ type: Object, default: {} })
  preferences?: Record<string, any>;
}

export const GpsUserSchema = SchemaFactory.createForClass(GpsUserEntity);
